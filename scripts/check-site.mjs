#!/usr/bin/env node
/**
 * Crawl the public site and fail on anything a visitor would hit as broken:
 *
 *   - every internal page in the sitemap, plus every internal link found on
 *     those pages, must return 200 (redirects are followed);
 *   - every internal asset (img/video/source/script/link href, og:image,
 *     JSON-LD urls) must return 200;
 *   - every link marked as a download, or pointing at a .pdf/.docx/.xlsx/.csv/.zip
 *     file, must return 200 (a promised download that 404s is a broken promise);
 *   - every JSON-LD block must parse, and must not carry ratings or reviews
 *     (we have none to show);
 *   - wa.me / mailto links must not be empty.
 *
 * External links are checked too (HEAD, then GET), but only reported as
 * warnings, because some sites block bots.
 *
 * Usage:
 *   node scripts/check-site.mjs                 # https://memberbook.in
 *   node scripts/check-site.mjs http://localhost:3000
 *   node scripts/check-site.mjs --strict-external   # external failures fail too
 */

const args = process.argv.slice(2);
const strictExternal = args.includes("--strict-external");
const base = (args.find(a => !a.startsWith("--")) || "https://memberbook.in").replace(/\/$/, "");
const origin = new URL(base).origin;

// Logged-in or per-token pages are not part of the public site.
const SKIP_PREFIXES = ["/dashboard", "/admin", "/api/", "/onboarding", "/invite/", "/pay/", "/m/", "/checkin/", "/receipt/", "/unsubscribe/", "/r/", "/s/", "/p/", "/review-poster/", "/review/", "/auth/", "/cdn-cgi/"];
const DOWNLOAD_EXT = /\.(pdf|docx?|xlsx?|csv|zip|pptx?)(\?|#|$)/i;
const CONCURRENCY = 6;

const errors = [];
const warnings = [];
const statusCache = new Map(); // url -> Promise<number>
const visitedPages = new Set();
const externalSeen = new Map(); // url -> first page it was seen on

function isSkipped(pathname) {
  return SKIP_PREFIXES.some(p => pathname === p.replace(/\/$/, "") || pathname.startsWith(p));
}

function normalise(href, pageUrl) {
  if (!href) return null;
  href = href.trim().replace(/&amp;/g, "&");
  if (href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("tel:") || href.startsWith("sms:") || href.startsWith("data:") || href.startsWith("blob:")) return null;
  try {
    const u = new URL(href, pageUrl);
    u.hash = "";
    return u;
  }
  catch {
    return null;
  }
}

async function fetchStatus(url, { external = false } = {}) {
  if (!statusCache.has(url)) {
    statusCache.set(url, (async () => {
      const opts = { redirect: "follow", headers: { "user-agent": "MemberBookSiteCheck/1.0" }, signal: AbortSignal.timeout(20000) };
      try {
        let res = await fetch(url, { ...opts, method: "HEAD" });
        // Some servers (and some of our routes) don't answer HEAD properly.
        if (res.status >= 400 || (external && res.status !== 200)) res = await fetch(url, { ...opts, method: "GET" });
        return res.status;
      }
      catch (e) {
        return `ERR ${e.cause?.code || e.name}`;
      }
    })());
  }
  return statusCache.get(url);
}

async function fetchPage(url) {
  const res = await fetch(url, { redirect: "follow", headers: { "user-agent": "MemberBookSiteCheck/1.0" }, signal: AbortSignal.timeout(30000) });
  return { status: res.status, html: res.status === 200 ? await res.text() : "", finalUrl: res.url };
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[2] ?? m[3] ?? m[4]) : null;
}

function extract(html) {
  const links = [];
  const assets = [];
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const tag = m[0];
    links.push({ href: attr(tag, "href"), download: /\sdownload(\s|=|>)/i.test(tag) });
  }
  for (const m of html.matchAll(/<(img|video|source|script|iframe|audio|track)\b[^>]*>/gi)) {
    for (const a of ["src", "poster"]) {
      const v = attr(m[0], a);
      if (v) assets.push(v);
    }
    const srcset = attr(m[0], "srcset");
    if (srcset) for (const part of srcset.split(",")) assets.push(part.trim().split(/\s+/)[0]);
  }
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = (attr(m[0], "rel") || "").toLowerCase();
    if (/(icon|stylesheet|manifest|preload|apple-touch-icon)/.test(rel) && !/modulepreload|prefetch|dns-prefetch|preconnect/.test(rel)) {
      const v = attr(m[0], "href");
      if (v) assets.push(v);
    }
  }
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const prop = (attr(m[0], "property") || attr(m[0], "name") || "").toLowerCase();
    if (/^(og:image|og:video|twitter:image)$/.test(prop)) {
      const v = attr(m[0], "content");
      if (v) assets.push(v);
    }
  }
  const jsonLd = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  return { links, assets, jsonLd };
}

function collectJsonLdUrls(node, out) {
  if (!node || typeof node !== "object") return;
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === "string" && /^(url|logo|image|thumbnailUrl|contentUrl|item)$/.test(k) && v.startsWith("http")) out.push(v);
    else if (typeof v === "object") collectJsonLdUrls(v, out);
  }
}

function findKeys(node, keys, out = []) {
  if (!node || typeof node !== "object") return out;
  for (const [k, v] of Object.entries(node)) {
    if (keys.includes(k)) out.push(k);
    if (k === "@type" && (v === "Review" || (Array.isArray(v) && v.includes("Review")))) out.push("Review");
    if (typeof v === "object") findKeys(v, keys, out);
  }
  return out;
}

async function checkInternal(u, page, kind) {
  const status = await fetchStatus(u.href);
  if (status !== 200) errors.push(`${kind} ${u.pathname}${u.search} -> ${status} (on ${page})`);
  return status;
}

async function crawl(startUrls) {
  const queue = [...startUrls];
  const inflight = new Set();

  async function processPage(url) {
    let page;
    try {
      page = await fetchPage(url);
    }
    catch (e) {
      errors.push(`page ${url} -> ERR ${e.cause?.code || e.name}`);
      return;
    }
    if (page.status !== 200) {
      errors.push(`page ${new URL(url).pathname} -> ${page.status}`);
      return;
    }
    const path = new URL(url).pathname;
    const { links, assets, jsonLd } = extract(page.html);

    // JSON-LD
    for (const block of jsonLd) {
      let data;
      try {
        data = JSON.parse(block);
      }
      catch {
        errors.push(`JSON-LD does not parse on ${path}`);
        continue;
      }
      const bad = findKeys(data, ["aggregateRating", "ratingValue", "reviewCount", "review"]);
      if (bad.length) errors.push(`JSON-LD on ${path} has ${[...new Set(bad)].join(", ")}: we have no real ratings or reviews to show`);
      const urls = [];
      collectJsonLdUrls(data, urls);
      for (const v of urls) assets.push(v);
    }

    const checks = [];
    for (const { href, download } of links) {
      // wa.me/?text=... (pick a chat) is fine; wa.me with neither a number nor text goes nowhere.
      if (href !== null && /^(https:\/\/)?wa\.me\/?(\?(?!.*\btext=)|$)/.test(href)) errors.push(`WhatsApp link with no number on ${path}`);
      if (href === "mailto:" || href === "") errors.push(`empty link on ${path}`);
      const u = normalise(href, url);
      if (!u || !/^https?:$/.test(u.protocol)) continue;
      if (u.origin === origin) {
        const isDownload = download || DOWNLOAD_EXT.test(u.pathname);
        if (isDownload) checks.push(checkInternal(u, path, "download"));
        else if (!isSkipped(u.pathname)) {
          const key = u.origin + u.pathname + u.search;
          if (!visitedPages.has(key)) {
            visitedPages.add(key);
            queue.push(key);
          }
        }
      }
      else if (!externalSeen.has(u.href)) {
        externalSeen.set(u.href, path);
      }
    }
    for (const a of assets) {
      const u = normalise(a, url);
      if (!u || !/^https?:$/.test(u.protocol)) continue;
      if (u.origin === origin) checks.push(checkInternal(u, path, "asset"));
    }
    await Promise.all(checks);
  }

  for (const u of startUrls) visitedPages.add(u);
  while (queue.length || inflight.size) {
    while (queue.length && inflight.size < CONCURRENCY) {
      const next = queue.shift();
      const p = processPage(next).finally(() => inflight.delete(p));
      inflight.add(p);
    }
    if (inflight.size) await Promise.race(inflight);
  }
}

async function main() {
  const sitemap = await fetch(`${base}/sitemap.xml`).then(r => (r.ok ? r.text() : "")).catch(() => "");
  const fromSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => {
    const u = new URL(m[1]);
    return origin + u.pathname + u.search; // check the target we were given, not production
  });
  if (!fromSitemap.length) warnings.push("sitemap.xml is empty or missing");
  const start = [...new Set([`${origin}/`, ...fromSitemap])];
  await crawl(start);

  // External links: warnings by default.
  const ext = [...externalSeen.entries()];
  let i = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (i < ext.length) {
      const [href, page] = ext[i++];
      const host = new URL(href).hostname;
      // wa.me and social sites answer bots with redirects/blocks; only check the shape above.
      if (/(^|\.)(wa\.me|whatsapp\.com|instagram\.com|facebook\.com|linkedin\.com|x\.com|twitter\.com)$/.test(host)) continue;
      const status = await fetchStatus(href, { external: true });
      if (status !== 200) (strictExternal ? errors : warnings).push(`external ${href} -> ${status} (on ${page})`);
    }
  }));

  const uniq = list => [...new Set(list)];
  console.log(`Checked ${visitedPages.size} pages and ${statusCache.size} URLs on ${origin}`);
  for (const w of uniq(warnings)) console.log(`WARN  ${w}`);
  for (const e of uniq(errors)) console.log(`FAIL  ${e}`);
  if (errors.length) {
    console.log(`\n${uniq(errors).length} problem(s) found.`);
    process.exit(1);
  }
  console.log("No broken links, downloads, assets or structured data found.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
