#!/usr/bin/env node
/**
 * "Build their bot": read a coaching centre's or library's PUBLIC website and
 * turn it into a front desk fact sheet, keeping only facts the page really says.
 *
 * 1. Fetch the home page and up to 6 linked pages about fees, courses, batches,
 *    admission, timings, contact (same site only, robots-friendly: one request at a time).
 * 2. An AI model extracts facts, each with the exact words from the page ("quote").
 * 3. Code checks every quote is really on the page and every number in the fact
 *    is in its quote. Anything that fails is dropped and listed in the report.
 * 4. Writes the sheet to a file and, with --save, creates a draft bot in the app.
 *
 * Usage:
 *   node scripts/front-desk-build.mjs --url https://example.in --type coaching --name "Example Classes" --city Lucknow [--lead-id 123] [--out sheet.json] [--save]
 * Model calls go through the app (MEMBERBOOK_ADMIN_TOKEN) or EVAL_PROXY_URL, like the verifier.
 */
import { writeFileSync } from "node:fs";
import { validateFactSheet, extractNumbers } from "../shared/utils/front-desk.ts";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
    return acc;
  }, []),
);
const APP_URL = process.env.APP_URL || "https://memberbook.in";
const MODEL = args.model || "@cf/google/gemma-4-26b-a4b-it";
const UA = "Mozilla/5.0 (compatible; MemberBookBot/1.0; +https://memberbook.in)";
const PAGE_HINT = /fee|course|batch|admission|contact|about|timing|program|class|seat|facilit|plan|pricing|library|study|shift|faculty|result/i;

export async function callModel(model, input) {
  const viaApp = process.env.MEMBERBOOK_ADMIN_TOKEN && !process.env.EVAL_PROXY_URL;
  const res = await fetch(viaApp ? `${APP_URL}/api/admin/front-desk/eval/run` : process.env.EVAL_PROXY_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${viaApp ? process.env.MEMBERBOOK_ADMIN_TOKEN : process.env.EVAL_PROXY_SECRET}`, "content-type": "application/json" },
    body: JSON.stringify({ model, input }),
  });
  const j = await res.json();
  if (j.ok === false) throw new Error(j.error || `HTTP ${res.status}`);
  const o = j.out || {};
  return typeof o.response === "string" ? o.response : o.choices?.[0]?.message?.content || "";
}

/** Visible text of an HTML page, plus its same-site links. */
export function htmlToText(html, baseUrl) {
  const links = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const u = new URL(m[1], baseUrl);
      if (u.host === new URL(baseUrl).host && /^https?:$/.test(u.protocol)) links.push({ url: u.toString().replace(/\/$/, ""), label: m[2].replace(/<[^>]+>/g, " ").trim() });
    } catch {
      /* skip */
    }
  }
  const text = html
    .replace(/<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8377;|&#x20b9;/gi, "₹")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  return { text, links };
}

async function fetchPage(url) {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (!res.ok || !(res.headers.get("content-type") || "").includes("html")) return null;
    return htmlToText(await res.text(), res.url);
  } catch {
    return null;
  }
}

export async function crawl(startUrl, maxPages = 7) {
  const home = await fetchPage(startUrl);
  if (!home) return { pages: [], error: `could not open ${startUrl}` };
  const pages = [{ url: startUrl, text: home.text }];
  const seen = new Set([startUrl.replace(/\/$/, "")]);
  const candidates = home.links.filter((l) => PAGE_HINT.test(l.url + " " + l.label) && !/\.(pdf|jpg|png|zip)$/i.test(l.url));
  for (const l of candidates) {
    if (pages.length >= maxPages) break;
    if (seen.has(l.url)) continue;
    seen.add(l.url);
    const p = await fetchPage(l.url);
    if (p && p.text.length > 200) pages.push({ url: l.url, text: p.text });
  }
  return { pages };
}

/** Acronyms and capitalised names in a fact (SSC, Delhi Police) that the site never mentions. */
function namesNotOnPage(text, squashedPage) {
  const names = String(text).match(/\b[A-Z][A-Za-z/&.-]{1,}\b/g) || [];
  const common = new Set(["The", "They", "Students", "Classes", "Class", "Course", "Courses", "Fees", "Fee", "Batch", "Batches", "Monday", "Sunday", "Saturday", "English", "Hindi", "Online", "Offline", "A", "An", "It", "Free", "Both", "Each", "All"]);
  return [...new Set(names)].filter((n) => !common.has(n) && !squashedPage.includes(squash(n)));
}

/** A real Indian phone number, or "" (sites often run numbers together: 479993688938). */
export function cleanPhone(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(d)) return d;
  if (/^91[6-9]\d{9}$/.test(d)) return d.slice(2);
  if (/^0[6-9]\d{9}$/.test(d)) return d.slice(1);
  if (/^0\d{9,10}$/.test(d)) return d; // landline with STD code
  return "";
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** A fact about a date that has passed (an old batch start, last year's test). Past results are fine. */
export function isStale(fact, today = new Date()) {
  if (/result|selection|achiev|topper|rank|placed/i.test(`${fact.topic} ${fact.text}`)) return false;
  const year = today.getUTCFullYear();
  if ((String(fact.text).match(/\b20\d{2}\b/g) || []).some((y) => Number(y) < year)) return true;
  for (const m of String(fact.text).matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*,?\s+(20\d{2})\b/g)) {
    const mi = MONTHS.indexOf(m[2].toLowerCase());
    if (mi >= 0 && Date.UTC(Number(m[3]), mi, Number(m[1]) + 1) < today.getTime()) return true;
  }
  return false;
}

const squash = (s) => String(s).toLowerCase().replace(/[\s,.:;()'"`’‘“”\-–—|/]+/g, "");

const EXTRACT_PROMPT = (type) => `You turn the public website text of an Indian ${type === "library" ? "self-study library" : "coaching centre"} into a fact sheet for its WhatsApp front desk.

Extract only facts a ${type === "library" ? "student asking about a seat" : "student or parent asking about admission"} would want: courses or shifts, fees, batch or shift timings, opening hours, address, phone, admission steps and documents, demo/trial, seats, facilities, teachers, results, payment, refund rules, medium.

STRICT RULES
- Every fact must come with "quote": words copied EXACTLY from the page text (one short span, max 200 characters). No quote, no fact.
- "text" restates only what the quote says, in plain English. Never add numbers, dates or claims that are not in the quote.
- Skip marketing fluff ("best coaching", "100% results") unless it is a specific checkable claim with a number and a year.
- Skip anything about other people's personal data, and anything older than 2024 (old fees, old batches).
- If the page has no fee, don't invent one.

Return only JSON:
{"address": "<as written or empty>", "phone": "<main phone as written or empty>", "area": "<locality or empty>", "facts": [{"topic": "<short label>", "text": "<fact>", "quote": "<exact words>", "source": "<page url>"}]}`;

export async function buildSheet({ url, type, name, city }) {
  const { pages, error } = await crawl(url);
  if (!pages.length) return { sheet: null, report: { error } };
  const corpus = pages.map((p) => `=== PAGE ${p.url}\n${p.text.slice(0, 6000)}`).join("\n\n").slice(0, 24000);
  const raw = await callModel(MODEL, {
    messages: [{ role: "system", content: EXTRACT_PROMPT(type) }, { role: "user", content: corpus }],
    max_tokens: 3000,
    temperature: 0,
    chat_template_kwargs: { enable_thinking: false },
  });
  let parsed;
  try {
    parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    return { sheet: null, report: { error: "model did not return JSON", raw: raw.slice(0, 500) } };
  }
  const allText = squash(pages.map((p) => p.text).join("\n"));
  const kept = [];
  const dropped = [];
  for (const f of parsed.facts || []) {
    const quote = String(f.quote || "");
    const why = !quote
      ? "no quote"
      : !allText.includes(squash(quote))
        ? "quote is not on the page"
        : extractNumbers(f.text).filter((n) => Number(n) > 1 && !extractNumbers(quote).includes(n)).length
          ? "fact has numbers its quote doesn't"
          : namesNotOnPage(f.text, allText).length
            ? `fact names things not on the page: ${namesNotOnPage(f.text, allText).join(", ")}`
            : null;
    if (why) dropped.push({ ...f, why });
    else kept.push({ topic: String(f.topic).slice(0, 120), text: String(f.text).slice(0, 600), quote: quote.slice(0, 600), source: f.source || url });
  }
  const phone = cleanPhone(parsed.phone);
  const phoneOk = phone && allText.includes(squash(parsed.phone));
  const addressOk = parsed.address && allText.includes(squash(parsed.address).slice(0, 40));
  const { sheet, problems } = validateFactSheet({
    businessName: name,
    type,
    city,
    area: parsed.area || undefined,
    address: addressOk ? parsed.address : undefined,
    phone: phoneOk ? phone : undefined,
    website: url,
    facts: kept,
  });
  return {
    sheet,
    report: {
      pages: pages.map((p) => p.url),
      kept: kept.length,
      dropped,
      problems,
      hasFees: kept.some((f) => /fee|₹|rs\.?\s?\d|price/i.test(f.topic + f.text)),
      hasTimings: kept.some((f) => /\b\d{1,2}(:\d{2})?\s?(am|pm)\b|timing|shift|batch/i.test(f.topic + f.text)),
    },
  };
}

async function main() {
  if (!args.url || !args.type || !args.name || !args.city) {
    console.error("Usage: node scripts/front-desk-build.mjs --url <site> --type coaching|library --name <business> --city <city> [--out file] [--save] [--lead-id N]");
    process.exit(1);
  }
  const { sheet, report } = await buildSheet({ url: args.url, type: args.type, name: args.name, city: args.city });
  console.error(JSON.stringify(report, null, 2));
  if (!sheet) process.exit(2);
  if (args.out) writeFileSync(args.out, JSON.stringify(sheet, null, 2));
  else console.log(JSON.stringify(sheet, null, 2));
  if (args.save) {
    const res = await fetch(`${APP_URL}/api/admin/front-desk/bots`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.MEMBERBOOK_ADMIN_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ sheet, sourceUrls: report.pages, outreachLeadId: Number(args["lead-id"]) || undefined }),
    });
    console.error(res.status, await res.text());
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
