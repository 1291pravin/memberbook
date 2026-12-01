#!/usr/bin/env node
/**
 * Checks the public site's source for promises the product doesn't keep.
 * Runs in a second with plain Node (22.18+, which reads the .ts data files
 * directly), so it needs no npm install. Run it before shipping any copy:
 *
 *   node scripts/check-claims.mjs
 *
 * It fails on:
 *   1. internal links (to="/...", href="/...", related guide slugs) that match no
 *      page, guide, blog post, city page or public file;
 *   2. links with ?query params the target page never reads (a CTA whose
 *      choice is silently dropped), and /page#anchor links with no such id;
 *   3. pages whose title promises a template, download, PDF or generator but
 *      that have nothing to copy, download or use;
 *   4. plan prices or trial lengths that don't match shared/utils/plans.ts;
 *   5. made-up social proof: customer counts, "most popular", "loved by",
 *      testimonials, ratings, "industry average" figures;
 *   6. claims we have made before that turned out false (see FALSE_CLAIMS).
 *
 * The live counterpart is scripts/check-site.mjs, which crawls the deployed
 * site for broken links, downloads, assets and structured data.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..");
const read = p => readFileSync(join(root, p), "utf8");

const { guides } = await import(join(root, "app/data/guides.ts"));
const { blogPosts } = await import(join(root, "app/data/blogPosts.ts"));
const { localPages, kindInfo } = await import(join(root, "app/data/local-pages.ts"));
const { PLANS, PLAN_TRIAL_DAYS } = await import(join(root, "shared/utils/plans.ts"));

const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);

// ───────────────────────────── Which files are public ─────────────────────────────
function walk(dir) {
  const out = [];
  for (const name of readdirSync(join(root, dir))) {
    const p = `${dir}/${name}`;
    if (statSync(join(root, p)).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const PRIVATE_PAGE_DIRS = ["app/pages/dashboard/", "app/pages/admin/", "app/pages/onboarding/", "app/pages/invite/", "app/pages/outlets"];
const allPages = walk("app/pages").filter(p => p.endsWith(".vue"));
const publicPages = allPages.filter(p => !PRIVATE_PAGE_DIRS.some(d => p.startsWith(d)));
const publicSources = [
  ...publicPages,
  "app/layouts/default.vue",
  "app/error.vue",
  "app/components/LocalLanding.vue",
  "app/data/guides.ts",
  "app/data/blogPosts.ts",
  "app/data/local-pages.ts",
  "app/data/fee-reminder-generator.ts",
  "public/llms.txt",
].filter(p => existsSync(join(root, p)));

// ───────────────────────────── Known routes ─────────────────────────────
// Static pages from app/pages, plus the dynamic pages whose slugs we know.
const staticRoutes = new Map(); // path -> page file
const dynamicPrefixes = []; // prefixes served by token/slug pages we can't enumerate
for (const file of allPages) {
  let path = file.replace(/^app\/pages/, "").replace(/\.vue$/, "").replace(/\/index$/, "") || "/";
  if (path === "") path = "/";
  if (path.includes("[")) {
    dynamicPrefixes.push(path.slice(0, path.indexOf("[")));
    continue;
  }
  staticRoutes.set(path, file);
}
for (const g of guides) staticRoutes.set(`/guides/${g.slug}`, "app/pages/guides/[slug].vue");
for (const b of blogPosts) staticRoutes.set(`/blog/${b.slug}`, "app/pages/blog/[slug].vue");
for (const p of localPages) staticRoutes.set(`/${kindInfo[p.kind].path}/${p.slug}`, `app/pages/${kindInfo[p.kind].path}/[city].vue`);
// Pages whose slug lists we just enumerated must not also count as "any slug goes".
const enumerated = new Set(["/guides/", "/blog/", ...Object.values(kindInfo).map(k => `/${k.path}/`)]);
const openPrefixes = [...new Set(dynamicPrefixes)].filter(p => !enumerated.has(p));
// Server routes and API.
openPrefixes.push("/api/", "/auth/", "/r/", "/s/", "/receipt/", "/unsubscribe/");
const publicFiles = new Set(walk("public").map(p => p.replace(/^public/, "")));

function routeFile(path) {
  if (staticRoutes.has(path)) return staticRoutes.get(path);
  if (publicFiles.has(path)) return "public";
  if (openPrefixes.some(p => path.startsWith(p) && path.length > p.length)) return "dynamic";
  return null;
}

// ───────────────────────────── 1 + 2. Links ─────────────────────────────
const LINK_RE = /(?:\bto|\bhref)\s*[=:]\s*\\?["'`]`?(\/[^"'`\\\s]*)/g;
for (const file of publicSources) {
  const src = read(file);
  const absolute = [...src.matchAll(/https:\/\/memberbook\.in(\/[^\s)"'`<>\\]*)/g)].map(m => [m[0], m[1]]);
  for (const m of [...src.matchAll(LINK_RE), ...absolute]) {
    // A template literal may build the query or anchor (`/register?plan=${key}`); only the path must be literal.
    const raw = m[1].replace(/\$\{[^}]*\}?/g, "X");
    if (/\$\{/.test(m[1].split(/[?#]/)[0]) || raw.startsWith("//")) continue;
    const [beforeHash, hash] = raw.split("#");
    const [path, query] = beforeHash.split("?");
    const cleanPath = path.length > 1 ? path.replace(/\/$/, "") : path;
    const target = routeFile(cleanPath || "/");
    if (!target) {
      fail(file, `link to ${raw} goes nowhere (no page, guide, blog post, city page or public file)`);
      continue;
    }
    if (target === "public" || target === "dynamic") continue;
    const targetSrc = read(target);
    if (query) {
      for (const pair of query.split("&")) {
        const key = pair.split("=")[0];
        if (!key || /^(utm_|gclid|fbclid|ref$)/.test(key)) continue; // read site-wide by analytics
        const reads = new RegExp(`query(\\??\\.)${key}\\b|query\\[["']${key}["']\\]|searchParams\\.get\\(["']${key}["']\\)`).test(targetSrc);
        if (!reads) fail(file, `link ${raw} passes ?${key}= but ${target} never reads it, so the choice is lost`);
      }
    }
    if (hash && !new RegExp(`id=["']${hash}["']`).test(targetSrc)) {
      fail(file, `link ${raw} points at #${hash}, but ${target} has no element with that id`);
    }
  }
}
// Related guides and city-page guide lists must exist.
const guideSlugs = new Set(guides.map(g => g.slug));
for (const g of guides) for (const r of g.related || []) if (!guideSlugs.has(r)) fail("app/data/guides.ts", `${g.slug} lists related guide "${r}", which doesn't exist`);
for (const [kind, info] of Object.entries(kindInfo)) for (const g of info.guides) if (!guideSlugs.has(g.slug)) fail("app/data/local-pages.ts", `${kind} city pages link guide "${g.slug}", which doesn't exist`);

// ───────────────────────────── 3. Promised deliverables ─────────────────────────────
// A page whose title promises something to take away must actually give it.
// Pages still being fixed elsewhere are listed here with the reason; remove the
// entry as soon as the page delivers.
const PENDING_DELIVERABLES = {
  "gym-membership-form-format": "free printable form is being built in the thread \"Build free gym membership form tool\"",
};
const PROMISE_RE = /\b(template|templates|download|downloadable|printable|pdf|generator|format)\b/i;
function delivers(html) {
  return /class=\\?"template\\?"/.test(html) // copy-paste blocks
    || /<table\b/.test(html) // a format laid out
    || /<pre\b/.test(html)
    || /href=\\?"\/tools\/[^"\\]+/.test(html) // a working tool
    || /\bdownload\b[^>]*>|href=\\?"[^"\\]+\.(pdf|docx?|xlsx?|csv)/i.test(html); // a real file
}
for (const g of guides) {
  const promise = [g.title, g.metaTitle, g.description].join(" ");
  if (!PROMISE_RE.test(promise)) continue;
  if (delivers(g.content)) {
    if (PENDING_DELIVERABLES[g.slug]) fail("scripts/check-claims.mjs", `guide ${g.slug} now delivers; remove it from PENDING_DELIVERABLES`);
    continue;
  }
  if (PENDING_DELIVERABLES[g.slug]) {
    console.log(`PENDING  /guides/${g.slug}: ${PENDING_DELIVERABLES[g.slug]}`);
    continue;
  }
  fail("app/data/guides.ts", `/guides/${g.slug} promises "${promise.match(PROMISE_RE)[0]}" in its title or description but has nothing to copy, download or use`);
}
for (const b of blogPosts) {
  const promise = [b.title, b.metaTitle || "", b.metaDescription || "", b.excerpt].join(" ");
  if (PROMISE_RE.test(promise) && !delivers(b.content)) fail("app/data/blogPosts.ts", `/blog/${b.slug} promises "${promise.match(PROMISE_RE)[0]}" but has nothing to copy, download or use`);
}
// Every tool page that says "download" must have a working download handler.
for (const file of publicPages.filter(p => p.startsWith("app/pages/tools/"))) {
  const src = read(file);
  if (/>\s*Download (PDF|template|file|form)/i.test(src) && !/\.save\(|download=|createObjectURL|\.output\(/.test(src)) fail(file, "offers a download but has no code that saves a file");
}

// ───────────────────────────── 4. Prices and trial ─────────────────────────────
const fmt = n => n.toLocaleString("en-IN");
const allowed = new Set(PLANS.flatMap(p => [p.monthly / 100, p.yearly / 100]).filter(Boolean).map(fmt));
const PRICE_RE = /(Autopilot|\bPro\b|automatic (?:WhatsApp )?(?:fee )?reminders|paid plans?)[^₹\n]{0,80}?(?:₹|Rs\.? ?)\s?([\d,]+)(?![\d,]*\s*(?:lakh|members|reminders))/gi;
const TRIAL_RE = /(\d+)[- ](?:day free trial|days? free)\b/gi;
for (const file of publicSources) {
  const src = read(file);
  for (const m of src.matchAll(PRICE_RE)) {
    const amount = m[2].replace(/,$/, "");
    if (!allowed.has(fmt(Number(amount.replace(/,/g, ""))))) fail(file, `"${m[0].slice(0, 90)}" quotes ₹${amount}; plans are ${[...allowed].map(a => `₹${a}`).join(", ")}`);
  }
  for (const m of src.matchAll(TRIAL_RE)) {
    if (Number(m[1]) !== PLAN_TRIAL_DAYS) fail(file, `"${m[0]}" but the free trial is ${PLAN_TRIAL_DAYS} days`);
  }
}

// ───────────────────────────── 5 + 6. Made-up proof and known false claims ─────────────────────────────
const FAKE_PROOF = [
  [/\b(hundreds|thousands|lakhs) of (gym owners|owners|businesses|customers|gyms|libraries|coaching (centres|centers)|tuition (centres|centers))\b[^.]{0,60}\b(use|using|trust|chose|choose|love)/i, "customer count we can't back"],
  [/\b\d[\d,]*\+? (happy |active )?(gyms|libraries|businesses|owners|customers|centres|centers) (use|using|trust|already)/i, "customer count we can't back"],
  [/\b(trusted by|loved by|join (over|hundreds|thousands)|happy customers)\b/i, "social proof we can't back"],
  [/\b(gym|library|tuition|coaching)?\s*(owners|centers|centres) love MemberBook/i, "\"love MemberBook\" claim"],
  [/\bjoin (\w+ )?(owners|businesses|centers|centres|coaching centers|coaching centres) (already |across )/i, "implied customer base"],
  [/["'>]Most popular["'<]/, "\"Most popular\" with no sales to back it"],
  [/aggregateRating|ratingValue|reviewCount|"@type":\s*"Review"/, "rating or review markup with no real reviews"],
  [/<blockquote\b|testimonial/i, "testimonial (only real, named, permitted quotes; then add it to ALLOWED)"],
  [/\bindustry average\b/i, "\"industry average\" figure with no source"],
  [/\breal example\b/i, "\"real example\" that is really an illustration"],
];
// Each of these was once on the site and wasn't true. Keep them here so they can't come back.
const FALSE_CLAIMS = [
  [/(MemberBook|Autopilot|\bwe\b|each member)[^.]{0,80}reminders?(?: messages)? (?:in|can be sent in) (?:English or Hindi|Hindi|Marathi|your language)|reminder messages in your language/i, "MemberBook's reminders are English only"],
  [/lending librar/i, "we don't do book lending"],
  [/\bclinics?\b(?![^.]*(later|not yet|coming))/i, "we don't serve clinics"],
  [/security deposits?/i, "no security deposit tracking"],
  [/works even with poor internet|works offline/i, "the app needs a connection"],
  [/product (demo|walkthrough)s?\b/i, "no human demos (founder doesn't do calls)"],
  [/being switched on gradually/i, "automatic reminders are live on Autopilot"],
  [/"operatingSystem":\s*"[^"]*(Android|iOS)/, "there is no Android or iOS app, only the web app"],
  [/"inLanguage":\s*\[[^\]]*hi-IN/, "the app is not in Hindi"],
  [/conversion-focused|intent-matched|schema markup|guide them naturally to register/i, "internal marketing notes shown to visitors"],
  [/members whose plan ended get a friendly/i, "\"we miss you\" goes to paid-up members who stopped checking in"],
];
const ALLOWED = [
  // [file, regex] pairs for reviewed exceptions, e.g. a real testimonial with permission.
  ["app/pages/tools/fee-reminder-message-generator.vue", /"inLanguage"/], // the generator itself writes Hindi and Marathi
];
const lines = src => src.split("\n");
for (const file of publicSources) {
  const src = read(file);
  lines(src).forEach((line, i) => {
    for (const [re, why] of [...FAKE_PROOF, ...FALSE_CLAIMS]) {
      if (!re.test(line)) continue;
      if (ALLOWED.some(([f, r]) => f === file && r.test(line))) continue;
      fail(`${file}:${i + 1}`, `${why}: "${line.trim().slice(0, 120)}"`);
    }
  });
}

// ───────────────────────────── Report ─────────────────────────────
if (errors.length) {
  for (const e of errors) console.log(`FAIL  ${e}`);
  console.log(`\n${errors.length} problem(s). Fix the page, or if the claim is now true, update this script.`);
  process.exit(1);
}
console.log(`OK  ${publicSources.length} public source files, ${staticRoutes.size} routes, ${guides.length} guides, ${blogPosts.length} blog posts, ${localPages.length} city pages checked.`);
