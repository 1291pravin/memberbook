#!/usr/bin/env node
/**
 * Autopilot daily check (docs/autopilot.md): the health watch plus the journey
 * robot, boiled down to one short report.
 *
 *   MEMBERBOOK_ADMIN_TOKEN=... node scripts/autopilot/run.mjs [--base https://memberbook.in] [--out autopilot-report] [--skip-journey]
 *
 * Writes <out>/report.md, <out>/watch.json, <out>/journey.json and screenshots.
 * Prints "AUTOPILOT STATUS: green|amber|red" as its last line. Always exits 0
 * unless the script itself breaks, so a red day never looks like a crash.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : def;
};
const BASE = arg("base", process.env.MEMBERBOOK_URL || "https://memberbook.in").replace(/\/$/, "");
const OUT = arg("out", "autopilot-report");
const TOKEN = process.env.MEMBERBOOK_ADMIN_TOKEN || "";
const here = dirname(fileURLToPath(import.meta.url));

mkdirSync(OUT, { recursive: true });

// 1. Health watch: where real owners get stuck, what is breaking.
let watch = null;
let watchError = null;
if (!TOKEN) watchError = "MEMBERBOOK_ADMIN_TOKEN is not set";
else {
  try {
    const res = await fetch(`${BASE}/api/admin/health-watch?days=28`, { headers: { authorization: `Bearer ${TOKEN}` } });
    if (res.ok) watch = await res.json();
    else watchError = `health watch returned HTTP ${res.status}`;
  }
  catch (err) {
    watchError = String(err?.message || err);
  }
}
if (watch) writeFileSync(join(OUT, "watch.json"), JSON.stringify(watch, null, 2));

// 2. Journey robot on the live site.
let journey = null;
if (!args.includes("--skip-journey")) {
  const run = spawnSync(process.execPath, [join(here, "journey.mjs"), "--base", BASE, "--out", OUT], {
    encoding: "utf8",
    env: process.env,
    timeout: 6 * 60 * 1000,
  });
  process.stdout.write(run.stdout || "");
  if (run.stderr) process.stderr.write(run.stderr.slice(-2000));
  const file = join(OUT, "journey.json");
  journey = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { ok: false, steps: [], checks: [], error: (run.stderr || "journey robot did not run").slice(-500) };
}

// 3. One verdict.
const journeyFailed = journey && !journey.ok;
const cleanupFailed = journey?.cleanup && !journey.cleanup.ok;
let status = watch?.status ?? "amber";
if (journeyFailed) status = "red";
if (watchError && status === "green") status = "amber";

const lines = [];
lines.push(`# Autopilot check ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC: ${status.toUpperCase()}`, "");

lines.push("## Journey robot");
if (!journey) lines.push("- skipped");
else {
  lines.push(`- ${journey.ok ? "PASS" : "FAIL"}: ${journey.type ?? ""} owner on a phone, ${(journey.totalMs / 1000 || 0).toFixed(0)}s, ${journey.checks?.length ?? 0} checks`);
  for (const s of (journey.steps || []).filter(s => !s.ok)) lines.push(`- step failed: ${s.name}: ${s.error} (screenshot ${s.screenshot ?? "none"}, at ${s.url ?? "?"})`);
  for (const c of (journey.checks || []).filter(c => !c.ok)) lines.push(`- check failed: ${c.name}${c.detail ? `: ${c.detail}` : ""}`);
  const slow = (journey.steps || []).filter(s => s.ok && s.ms > 5000);
  if (slow.length) lines.push(`- slow steps: ${slow.map(s => `${s.name} ${(s.ms / 1000).toFixed(1)}s`).join(", ")}`);
  if (cleanupFailed) lines.push(`- robot clean-up failed: ${journey.cleanup.error || journey.cleanup.status}`);
}
lines.push("");

lines.push("## Real owners (health watch, signups in the last 28 days)");
if (!watch) lines.push(`- not available: ${watchError}`);
else {
  lines.push(`- funnel: ${watch.funnel.map(f => `${f.step.replace(/_/g, " ")} ${f.count}`).join(" → ")}`);
  if (!watch.issues.length) lines.push("- no issues");
  for (const i of watch.issues) {
    lines.push(`- [${i.severity}] ${i.title}`);
    lines.push(`  why: ${i.why}`);
    for (const e of i.examples.slice(0, 3)) lines.push(`  e.g. ${JSON.stringify(e)}`);
  }
}
lines.push("");
lines.push(`AUTOPILOT STATUS: ${status}`);

const md = lines.join("\n");
writeFileSync(join(OUT, "report.md"), md);
console.log(`\n${md}`);
