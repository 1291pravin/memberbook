import type { H3Event } from "h3";
import { and, asc, eq, sql } from "drizzle-orm";

/**
 * First-party website analytics. The public site sends one beacon per page
 * view to /api/t. We keep a random visitor id in a first-party cookie, the
 * traffic source and Cloudflare's city/region guess. No IP address or user
 * agent is stored.
 */

export const VISITOR_COOKIE = "mb_vid";
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export interface Geo {
  country: string | null;
  region: string | null;
  city: string | null;
}

export interface TrafficSource {
  source: string;
  medium: string;
  campaign: string | null;
  referrerHost: string | null;
}

const clean = (value: unknown, max = 120): string | null => {
  if (typeof value !== "string") return null;
  const v = value.trim().slice(0, max);
  return v || null;
};

/** Country, region and city from Cloudflare's request.cf (falls back to the cf-ipcountry header). */
export function readGeo(event: H3Event): Geo {
  const ctx = event.context as { cf?: Record<string, unknown>; cloudflare?: { request?: { cf?: Record<string, unknown> } } };
  const cf = ctx.cf ?? ctx.cloudflare?.request?.cf ?? {};
  const country = clean(cf.country, 2) ?? clean(getHeader(event, "cf-ipcountry"), 2);
  return {
    country: country && country !== "XX" && country !== "T1" ? country.toUpperCase() : null,
    region: clean(cf.region, 80),
    city: clean(cf.city, 80),
  };
}

export function deviceFromUserAgent(ua: string): string {
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

/**
 * Crawlers and scripts. Only used for beacons our page JavaScript sends, so link
 * preview fetchers (WhatsApp, Facebook) never reach it. "WhatsApp/" is not in the
 * list on purpose: WhatsApp's in-app browser carries it, and members open their
 * pay, receipt and review links from WhatsApp.
 */
export function isBot(ua: string): boolean {
  return !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|curl|wget|python|axios|node-fetch|go-http|java\/|monitor|uptime|google-|notebooklm|scanner|phantom|selenium|puppeteer|playwright/i.test(ua);
}

/**
 * Cloud and hosting networks (by Cloudflare's request.cf.asn). People don't browse
 * from these; scripted browsers that run our JS beacon do (about 60% of the
 * "visitors" we counted in Dec 2026 were single-page desktop hits from abroad).
 */
const DATACENTER_ASNS = new Set([
  13335, // Cloudflare
  15169, 396982, 19527, // Google, Google Cloud
  16509, 14618, 8987, // Amazon / AWS
  8075, 8068, // Microsoft / Azure
  14061, // DigitalOcean
  16276, // OVH
  24940, 213230, // Hetzner
  63949, // Linode / Akamai
  20473, // Vultr / Choopa
  31898, // Oracle Cloud
  45102, 37963, // Alibaba Cloud
  132203, 45090, // Tencent Cloud
  136907, 55990, // Huawei Cloud
  53667, // BuyVM / FranTech
  51167, // Contabo
  60781, 28753, // Leaseweb
  9009, // M247
  32934, // Meta
  218785, // TC Datacenter
  212238, // Datacamp / CDN77
  62240, // Clouvider
  46562, // Performive
  40021, // Contabo US
  36352, // ColoCrossing
  396356, // Latitude.sh
]);

export function isDatacenterVisit(event: H3Event): boolean {
  const ctx = event.context as { cf?: Record<string, unknown>; cloudflare?: { request?: { cf?: Record<string, unknown> } } };
  const cf = ctx.cf ?? ctx.cloudflare?.request?.cf ?? {};
  const asn = Number(cf.asn);
  return Number.isInteger(asn) && DATACENTER_ASNS.has(asn);
}

/**
 * Pages whose URL holds a private token (a pay link, a receipt, an invite). We
 * store the page kind only, never the token: /pay/:token.
 */
const TOKEN_PAGES = ["/pay", "/m", "/join", "/checkin", "/review", "/review-poster", "/receipt", "/unsubscribe", "/invite"];

/**
 * The path we store for a page view: no trailing slash, tokens replaced with
 * :token, and record ids in the logged-in app replaced with :id so pages group
 * together (/dashboard/members/:id). Invite links are turned into their invite
 * id by the beacon (see inviteVisitPath), not here.
 */
export function trackedPath(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  const parts = path.split("/");
  const first = `/${parts[1] ?? ""}`;
  if (parts.length > 2 && TOKEN_PAGES.includes(first)) return `${first}/:token`;
  if (first === "/dashboard" || first === "/admin") {
    return parts.map((part, i) => (i > 1 && /^\d+$/.test(part) ? ":id" : part)).join("/");
  }
  return path;
}

/**
 * Pages that are not part of the public website: the logged-in app and links we
 * send to owners and members. They are tracked, but kept out of the website
 * visitor numbers on the admin pages so those keep meaning "people who found
 * the site". Use sitePagesOnly in every site_visits query that counts visitors.
 */
const APP_SECTIONS = ["/dashboard", "/admin"];

export function isAppPage(path: string): boolean {
  return APP_SECTIONS.some(p => path === p || path.startsWith(`${p}/`))
    || TOKEN_PAGES.some(p => path.startsWith(`${p}/`));
}

/** SQL condition matching isAppPage's opposite: the row is a public website page. */
export const SITE_PAGES_SQL = `(${[
  ...APP_SECTIONS.map(p => `path <> '${p}' AND path NOT LIKE '${p}/%'`),
  ...TOKEN_PAGES.map(p => `path NOT LIKE '${p}/%'`),
].join(" AND ")})`;
export const sitePagesOnly = sql.raw(SITE_PAGES_SQL);

/**
 * The path to store for an invite link: /invite/id-<invite id> so we can tell
 * which owner or staff invite was opened, without keeping its token. Unknown
 * tokens become /invite/:token.
 */
export async function inviteVisitPath(token: string): Promise<string> {
  if (!/^[\w-]{8,128}$/.test(token)) return "/invite/:token";
  try {
    const [invite] = await db.select({ id: schema.orgInvites.id })
      .from(schema.orgInvites).where(eq(schema.orgInvites.token, token)).limit(1);
    return invite ? `/invite/id-${invite.id}` : "/invite/:token";
  }
  catch {
    return "/invite/:token";
  }
}

/** trackedPath, plus the invite id lookup for /invite/<token>. */
export async function storedPath(pathname: string): Promise<string> {
  const invite = /^\/invite\/([^/]+)\/?$/.exec(pathname);
  if (invite) return inviteVisitPath(decodeURIComponent(invite[1]!));
  return trackedPath(pathname);
}

/**
 * Page view for a page the server sends itself, with no Nuxt page and so no
 * beacon (the PDF receipt, the unsubscribe page). Never slows or breaks the
 * response: the insert runs after it is sent.
 */
export function recordServerPageView(event: H3Event, pathname: string) {
  try {
    if (event.method !== "GET") return;
    const ua = getHeader(event, "user-agent") ?? "";
    // Here link previews do reach us (no JavaScript needed), so skip WhatsApp's too.
    if (isBot(ua) || /whatsapp\/|telegrambot|skypeuripreview/i.test(ua) || isDatacenterVisit(event)) return;
    const visitorId = ensureVisitorId(event);
    const geo = readGeo(event);
    const job = db.insert(schema.siteVisits).values({
      visitorId,
      day: todayIST(),
      path: trackedPath(pathname),
      isLanding: false,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      device: deviceFromUserAgent(ua),
      createdAt: new Date().toISOString(),
    }).then(() => undefined).catch(error => console.warn("server page view failed", error));
    const ctx = event.context.cloudflare?.context as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
    if (ctx?.waitUntil) ctx.waitUntil(job);
    else if (typeof event.waitUntil === "function") event.waitUntil(job);
  }
  catch (error) {
    console.warn("server page view failed", error);
  }
}

const SEARCH = [
  ["google.", "Google"], ["bing.com", "Bing"], ["duckduckgo.com", "DuckDuckGo"], ["yahoo.", "Yahoo"],
  ["yandex.", "Yandex"], ["ecosia.org", "Ecosia"], ["search.brave.com", "Brave"],
  ["chatgpt.com", "ChatGPT"], ["chat.openai.com", "ChatGPT"], ["perplexity.ai", "Perplexity"],
  ["claude.ai", "Claude"], ["gemini.google.com", "Gemini"],
] as const;
const SOCIAL = [
  ["whatsapp", "WhatsApp"], ["wa.me", "WhatsApp"], ["facebook.com", "Facebook"], ["fb.com", "Facebook"],
  ["instagram.com", "Instagram"], ["youtube.com", "YouTube"], ["youtu.be", "YouTube"], ["t.co", "X"],
  ["twitter.com", "X"], ["x.com", "X"], ["linkedin.com", "LinkedIn"], ["lnkd.in", "LinkedIn"],
  ["reddit.com", "Reddit"], ["quora.com", "Quora"], ["telegram", "Telegram"], ["t.me", "Telegram"],
  ["pinterest.", "Pinterest"], ["threads.net", "Threads"],
] as const;
const AI_SOURCES = new Set(["ChatGPT", "Perplexity", "Claude", "Gemini"]);

function hostMatches(host: string, needle: string) {
  return needle.endsWith(".") ? host.includes(needle) : host === needle || host.endsWith(`.${needle}`) || host.includes(needle);
}

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Work out where a visit came from: UTM tags first, then ad click ids, then
 * the referrer. Our own domain as referrer counts as Direct.
 */
export function classifySource(params: URLSearchParams, referrer: string | null, ownHost: string): TrafficSource {
  let referrerHost: string | null = null;
  if (referrer) {
    try {
      referrerHost = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
    }
    catch { /* ignore bad referrer */ }
  }
  if (referrerHost && (referrerHost === ownHost || referrerHost.endsWith(`.${ownHost}`))) referrerHost = null;

  const utmSource = clean(params.get("utm_source"), 60);
  const utmMedium = clean(params.get("utm_medium"), 60)?.toLowerCase() ?? null;
  const campaign = clean(params.get("utm_campaign"), 80);

  if (utmSource) {
    const known = [...SEARCH, ...SOCIAL].find(([n]) => hostMatches(utmSource.toLowerCase(), n.replace(/\.$/, "")));
    return {
      source: known ? known[1] : titleCase(utmSource),
      medium: utmMedium ?? (known && SOCIAL.some(s => s[1] === known[1]) ? "social" : "campaign"),
      campaign,
      referrerHost,
    };
  }
  if (params.get("gclid") || params.get("gbraid") || params.get("wbraid")) {
    return { source: "Google", medium: "paid", campaign, referrerHost };
  }
  if (params.get("fbclid")) {
    const ig = referrerHost?.includes("instagram");
    return { source: ig ? "Instagram" : "Facebook", medium: "social", campaign, referrerHost };
  }
  if (!referrerHost) return { source: "Direct", medium: "direct", campaign, referrerHost };

  const search = SEARCH.find(([n]) => hostMatches(referrerHost!, n));
  if (search) return { source: search[1], medium: AI_SOURCES.has(search[1]) ? "ai" : "search", campaign, referrerHost };
  const social = SOCIAL.find(([n]) => hostMatches(referrerHost!, n));
  if (social) return { source: social[1], medium: "social", campaign, referrerHost };
  if (/mail\.|outlook\.|gmail/.test(referrerHost)) return { source: "Email", medium: "email", campaign, referrerHost };
  return { source: referrerHost, medium: "referral", campaign, referrerHost };
}

/** The visitor id from the cookie, creating and setting one if missing. */
export function ensureVisitorId(event: H3Event): string {
  const existing = getCookie(event, VISITOR_COOKIE);
  if (existing && /^[a-zA-Z0-9-]{8,64}$/.test(existing)) return existing;
  const id = crypto.randomUUID();
  setCookie(event, VISITOR_COOKIE, id, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: "lax",
    path: "/",
    maxAge: VISITOR_COOKIE_MAX_AGE,
  });
  return id;
}

/**
 * Attribution fields for a new user row: the visitor's first landing on the
 * site (source, campaign, landing page) and where they are signing up from.
 * Never throws: signup must not fail because of analytics.
 */
export async function signupAttribution(event: H3Event) {
  const geo = readGeo(event);
  const visitorId = getCookie(event, VISITOR_COOKIE);
  const base = {
    visitorId: visitorId && /^[a-zA-Z0-9-]{8,64}$/.test(visitorId) ? visitorId : null,
    signupSource: null as string | null,
    signupMedium: null as string | null,
    signupCampaign: null as string | null,
    signupLanding: null as string | null,
    signupCountry: geo.country,
    signupRegion: geo.region,
    signupCity: geo.city,
  };
  if (!base.visitorId) return base;
  try {
    const [first] = await db.select({
      source: schema.siteVisits.source,
      medium: schema.siteVisits.medium,
      campaign: schema.siteVisits.campaign,
      path: schema.siteVisits.path,
    })
      .from(schema.siteVisits)
      .where(and(eq(schema.siteVisits.visitorId, base.visitorId), eq(schema.siteVisits.isLanding, true)))
      .orderBy(asc(schema.siteVisits.createdAt))
      .limit(1);
    if (first) {
      base.signupSource = first.source;
      base.signupMedium = first.medium;
      base.signupCampaign = first.campaign;
      base.signupLanding = first.path;
    }
  }
  catch (error) {
    console.warn("signup attribution lookup failed", error);
  }
  return base;
}
