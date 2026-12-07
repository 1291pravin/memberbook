#!/usr/bin/env node
/**
 * Honesty check for a daily reel before it is rendered or posted:
 *
 *   node scripts/reels/check-episode.mjs <episode.json>
 *
 * Runs the same made-up-proof and known-false-claim rules as
 * scripts/check-claims.mjs (read from that file, so there is one list), plus:
 * plan prices and trial length must match shared/utils/plans.ts, the CTA page
 * must be one the /ig and /yt links know, and no app-store / Hindi-reminder /
 * offline promises. Exits 1 with the reasons on failure.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..", "..");
const spec = JSON.parse(readFileSync(process.argv[2], "utf8"));
const { PLANS, PLAN_TRIAL_DAYS } = await import(join(root, "shared/utils/plans.ts"));

// Pull the rule lists out of check-claims.mjs so both checks stay in step.
const src = readFileSync(join(root, "scripts/check-claims.mjs"), "utf8");
const grab = name => {
  const m = src.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n\\]);`));
  if (!m) throw new Error(`${name} not found in check-claims.mjs`);
  return new Function(`return ${m[1]}`)();
};
const rules = [...grab("FAKE_PROOF"), ...grab("FALSE_CLAIMS"),
  [/play ?store|app ?store|download (the|our) app|android app|ios app|iphone app/i, "there is no Android or iOS app, only the web app"],
  [/\b(in|into) hindi\b[^.]{0,40}reminder|reminders?[^.]{0,40}\bin hindi\b/i, "reminders are English only"],
  [/offline|without internet/i, "the app needs a connection"],
  [/\b(guarantee|guaranteed|100%)\b/i, "no guarantees"],
  [/\bAI (calls|calling)\b/i, "no AI calling"],
];

const text = [
  ...spec.scenes.flatMap(s => [s.text, s.sub, s.stamp, s.title, ...(s.items || []).flatMap(i => [i.title, i.sub, i.badge]),
    ...(s.bubbles || []).map(b => b.text), ...(s.tags || []), ...s.lines.map(l => l.en)]),
  spec.post?.instagram_caption, spec.post?.youtube_title, spec.post?.youtube_description,
].filter(Boolean).join("\n").replace(/\*/g, "");

const errors = [];
for (const [re, why] of rules) {
  const m = text.match(re);
  if (m) errors.push(`"${m[0]}": ${why}`);
}
const monthly = new Set(PLANS.map(p => p.monthly / 100));
for (const m of text.matchAll(/₹\s?([\d,]+)\s?(?:\/|per |a )\s?(?:month|mo)\b/gi)) {
  if (!monthly.has(Number(m[1].replace(/,/g, "")))) errors.push(`"${m[0]}" matches no plan price (${[...monthly].join(", ")})`);
}
for (const m of text.matchAll(/(\d+)[- ]day(?:s)? (?:free|trial)/gi)) {
  if (Number(m[1]) !== PLAN_TRIAL_DAYS) errors.push(`"${m[0]}" but the free trial is ${PLAN_TRIAL_DAYS} days`);
}
if (!["gym", "library", "coaching", "tuition", "home"].includes(spec.page)) errors.push(`page "${spec.page}" is not a /ig or /yt link target`);
if (spec.scenes.at(-1)?.type !== "cta") errors.push("last scene must be the cta");
for (const [k, v] of Object.entries(spec.post || {})) if (/\.in\/(ig|yt)\//.test(v) && !v.includes(`/${k.startsWith("youtube") ? "yt" : "ig"}/`)) errors.push(`${k} links the wrong platform's tracked link`);
if (!spec.scenes.some(s => ["reminder", "paid", "app"].includes(s.type)) || !/Illustration/.test(readFileSync(join(root, "scripts/reels/template.html"), "utf8")))
  errors.push("app mock-ups must carry the 'Illustration' label");

if (errors.length) {
  console.error(`✗ ${spec.id}: ${errors.length} problem(s)\n  ` + errors.join("\n  "));
  process.exit(1);
}
console.log(`✓ ${spec.id}: claims OK (${text.split(/\s+/).length} words checked)`);
