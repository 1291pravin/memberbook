#!/usr/bin/env node
/**
 * Journey robot: walks the live site like a brand-new owner on a phone and
 * checks that each screen makes sense. Part of the autopilot loop
 * (docs/autopilot.md).
 *
 *   node scripts/autopilot/journey.mjs [--base https://memberbook.in] [--out autopilot-report] [--type gym|library] [--keep]
 *
 * Signs up with a throwaway robot-<stamp>@robot.memberbook.invalid account
 * (never gets email) and a business named "Robot Test <stamp>" (left out of
 * every report), then deletes it through POST /api/admin/robot/cleanup
 * (needs MEMBERBOOK_ADMIN_TOKEN; --keep skips the clean-up).
 *
 * Writes <out>/journey.json and phone screenshots <out>/journey-*.png.
 * Exit code 0 = every check passed, 1 = something failed.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : def;
};
const BASE = arg("base", process.env.MEMBERBOOK_URL || "https://memberbook.in").replace(/\/$/, "");
const OUT = arg("out", "autopilot-report");
const KEEP = args.includes("--keep");
// Alternate gym and library by day so both onboarding paths get walked.
const TYPE = arg("type", new Date().getUTCDate() % 2 ? "gym" : "library");
const TOKEN = process.env.MEMBERBOOK_ADMIN_TOKEN || "";
const SLOW_MS = 8000;

mkdirSync(OUT, { recursive: true });

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch { ({ chromium } = require("@playwright/test")); }

const stamp = `${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7)}`;
const email = `robot-${stamp}@robot.memberbook.invalid`;
const password = `Robot-${Math.random().toString(36).slice(2, 12)}!`;
const businessName = `Robot Test ${stamp}`;

const istDate = (offsetDays) => {
  const d = new Date(Date.now() + 5.5 * 3600000 + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
};
const ddmmyyyy = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const report = {
  base: BASE,
  type: TYPE,
  account: email,
  business: businessName,
  startedAt: new Date().toISOString(),
  steps: [],
  checks: [],
  consoleErrors: [],
  serverErrors: [],
  cleanup: null,
  ok: true,
};

function check(name, ok, detail = "") {
  report.checks.push({ name, ok: Boolean(ok), detail });
  if (!ok) report.ok = false;
  return ok;
}

let currentStep = "start";
let shot = 0;

// The repo's own Playwright may want a browser build that isn't downloaded; fall back to a local Chromium.
async function launch() {
  if (process.env.PW_CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
  try { return await chromium.launch(); }
  catch (err) {
    for (const executablePath of ["/opt/pw-browsers/chromium", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"]) {
      if (existsSync(executablePath)) return chromium.launch({ executablePath, args: ["--headless=new", "--no-sandbox"] });
    }
    throw err;
  }
}
const browser = await launch();
const context = await browser.newContext({
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 MemberBookRobot",
  locale: "en-IN",
  timezoneId: "Asia/Kolkata",
});
// Mark the browser as internal so analytics and error reports skip it.
await context.addInitScript(() => {
  try { localStorage.setItem("mb_internal", "1"); }
  catch { /* storage blocked */ }
});
const page = await context.newPage();
page.setDefaultTimeout(20000);

page.on("console", (msg) => {
  if (msg.type() !== "error") return;
  const text = msg.text();
  if (/favicon|googletagmanager|google-analytics|gtag|Failed to load resource: the server responded with a status of 4\d\d/i.test(text)) return;
  report.consoleErrors.push({ step: currentStep, text: text.slice(0, 300) });
});
page.on("pageerror", err => report.consoleErrors.push({ step: currentStep, text: `Uncaught: ${String(err.message).slice(0, 300)}` }));
page.on("response", (res) => {
  if (res.status() >= 500) report.serverErrors.push({ step: currentStep, status: res.status(), url: res.url().replace(BASE, "").slice(0, 200) });
});

async function screenshot(label) {
  shot += 1;
  const file = `journey-${String(shot).padStart(2, "0")}-${label}.png`;
  try { await page.screenshot({ path: join(OUT, file), fullPage: false }); }
  catch { return null; }
  return file;
}

/** Things every app screen must get right on a phone. */
async function pageSanity(label) {
  const info = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    text: document.body.innerText.slice(0, 4000),
    path: location.pathname,
  }));
  check(`${label}: no sideways scrolling on a phone`, info.overflow <= 2, info.overflow > 2 ? `page is ${info.overflow}px wider than the screen` : "");
  check(`${label}: no error message on screen`, !/something went wrong|internal server error|\b500\b.*error|cannot read properties|undefined is not/i.test(info.text),
    (info.text.match(/.{0,60}(something went wrong|internal server error|cannot read properties|undefined is not).{0,60}/i) || [""])[0]);
  check(`${label}: page shows content`, info.text.trim().length > 40, info.text.trim().length <= 40 ? "page is (almost) blank" : "");
  return info;
}

async function step(name, fn, { critical = true } = {}) {
  currentStep = name;
  const started = Date.now();
  const entry = { name, ok: true, ms: 0, error: null, screenshot: null, url: null };
  try {
    await fn();
  }
  catch (err) {
    entry.ok = false;
    entry.error = String(err?.message || err).split("\n").slice(0, 3).join(" ").slice(0, 400);
    report.ok = false;
  }
  entry.ms = Date.now() - started;
  entry.url = page.url().replace(BASE, "");
  entry.screenshot = await screenshot(name.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 40));
  if (entry.ok && entry.ms > SLOW_MS) check(`${name}: finishes within ${SLOW_MS / 1000}s`, false, `took ${(entry.ms / 1000).toFixed(1)}s`);
  report.steps.push(entry);
  if (!entry.ok && critical) throw new Error(`stop: ${name}`);
  return entry.ok;
}

async function clickFirst(locators) {
  for (const l of locators) {
    if (await l.count() && await l.first().isVisible()) { await l.first().click(); return true; }
  }
  return false;
}

try {
  // Opening the page is its own step: since analytics loads late on purpose, "networkidle"
  // (our signal that the form is ready) takes ~4 s, which made "Sign up" miss the 8 s check
  // although the form and the API take under 1 s.
  await step("Open the sign-up page", async () => {
    await page.goto(`${BASE}/register`, { waitUntil: "networkidle" });
  });

  await step("Sign up", async () => {
    await page.getByPlaceholder(/your name/i).fill("Robot Owner");
    await page.getByPlaceholder(/you@example/i).fill(email);
    await page.locator("input[type=password]").first().fill(password);
    await page.locator("form button[type=submit]").first().click();
    await page.waitForURL(/\/onboarding/, { timeout: 20000 });
  });

  await step("Pick business type", async () => {
    await page.waitForLoadState("networkidle");
    const label = TYPE === "library" ? /library or study room/i : /gym or fitness/i;
    await page.locator("label").filter({ hasText: label }).first().click();
    await page.locator("#business-name").fill(businessName);
    await page.locator("label").filter({ hasText: /send fee reminders/i }).first().click();
    await page.getByRole("button", { name: /continue/i }).click();
    await page.waitForURL(/\/dashboard\/quick-add/, { timeout: 20000 });
    // Nobody added yet: the reminder comes first, for a made-up member, then the form.
    await page.getByTestId("quick-add-sample").waitFor({ timeout: 15000 }).catch(() => {});
    check("Quick-add: shows a sample reminder before asking for members", await page.getByTestId("quick-add-sample").count() > 0);
    check("Quick-add: sample says the member is made up", await page.getByText(/is a made-up/i).count() > 0);
    await page.getByRole("button", { name: /^add my \w+$/i }).click();
    await page.getByText(/add 3 \w+ to see your first reminder/i).first().waitFor({ timeout: 15000 }).catch(() => {});
    await pageSanity("Quick-add step");
    check("Quick-add: asks for 3 members with phone and due date", await page.getByText(/add 3 \w+ to see your first reminder/i).count() > 0);
    check("Quick-add: says what they wanted", await page.getByText(/you wanted fee reminders/i).count() > 0);
  });

  // Sign-up now lands on quick-add: 1 member with phone, a typed fee and a due date shows the reminder they'd get.
  await step("Quick-add one member and see the reminder", async () => {
    const due = new Date(Date.now() + (330 + 5 * 1440) * 60000).toISOString().slice(0, 10);
    await page.getByLabel(/^\w+ 1 name$/i).fill("Robot Member");
    await page.getByLabel(/^\w+ 1 whatsapp number$/i).fill("9000000003");
    const plan = page.getByLabel(/^\w+ 1 plan$/i);
    if (await plan.inputValue() !== "__new") await plan.selectOption("__new");
    await page.getByLabel(/^\w+ 1 fee in rupees$/i).fill("800");
    await page.getByLabel(/^\w+ 1 next fee due$/i).fill(due);
    await page.getByRole("button", { name: /save and see the reminder/i }).click();
    await page.getByTestId("quick-add-win").waitFor({ timeout: 20000 });
    check("Quick-add: shows the member's WhatsApp reminder", await page.getByText(/friendly fee reminder from/i).count() > 0);
    check("Quick-add: reminder has a Pay now link", await page.getByRole("link", { name: /pay now/i }).count() > 0);
  });

  await step("Open the upload step", async () => {
    await page.goto(`${BASE}/onboarding/wizard/upload`, { waitUntil: "networkidle" });
    check("Upload step: asks for the member list", await page.getByText(/send us your .* list/i).count() > 0);
  });

  await step("Choose to set it up myself", async () => {
    await page.getByRole("button", { name: /set it up myself/i }).click();
    await page.waitForURL(/\/onboarding\/wizard\/(?!upload)/);
  });

  await step("Create a plan", async () => {
    // Quick-add already made a plan, so the wizard may go straight to members.
    await page.waitForLoadState("networkidle");
    if (!/\/wizard\/plans/.test(page.url())) return;
    await page.getByPlaceholder(/monthly membership/i).fill("Monthly");
    await page.getByPlaceholder(/e\.g\. 1000/i).fill("800");
    await page.getByRole("button", { name: /create plan/i }).click();
    await page.waitForURL(url => !/\/wizard\/plans/.test(String(url)), { timeout: 20000 });
  });

  await step("Reach the members step", async () => {
    for (let i = 0; i < 3 && !/\/wizard\/members/.test(page.url()); i++) {
      await clickFirst([page.getByRole("button", { name: /^skip/i }), page.getByRole("button", { name: /next|continue/i })]);
      await page.waitForTimeout(800);
    }
    await page.waitForURL(/\/wizard\/members/);
  });

  // The Krishna case (org 51, 3 Dec 2026): a names-only list must not make Home say everyone has paid.
  await step("Paste a names-only list", async () => {
    await page.locator("#member-import-paste").fill("Amit Kumar\nPriya Sharma\nRahul Verma");
    await page.getByRole("button", { name: /^check /i }).click();
    await page.getByRole("button", { name: /^import \d+/i }).click();
    await page.getByText(/\d+ \w+ added/i).first().waitFor();
    check("Names-only import: all 3 added", await page.getByText(/3 \w+ added/i).count() > 0);
    await page.getByRole("button", { name: /^done$/i }).click();
    // Done navigates on its own; without this wait the next step clicked the members page's Skip mid-navigation.
    await page.waitForURL(url => !/\/wizard\/members/.test(String(url)), { timeout: 20000 });
    await page.waitForLoadState("networkidle");
  });

  await step("Finish onboarding", async () => {
    for (let i = 0; i < 4 && !/\/dashboard/.test(page.url()); i++) {
      const moved = await clickFirst([
        page.getByRole("button", { name: /run it alone/i }),
        page.getByRole("button", { name: /go to (your )?dashboard|open (my )?dashboard|finish|let's go/i }),
        page.getByRole("button", { name: /^skip/i }),
      ]);
      if (!moved) await page.goto(`${BASE}/dashboard`);
      await page.waitForTimeout(1200);
    }
    await page.waitForURL(/\/dashboard/);
  });

  await step("Home after names-only list", async () => {
    await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
    const info = await pageSanity("Home");
    check("Home: does not say everyone is paid up when nobody has a due date", !/everyone is paid up/i.test(info.text),
      "Home says 'Everyone is paid up' with 3 members and no due dates");
    check("Home: tells the owner what's missing (One step left)", /one step left/i.test(info.text));
  });

  await step("Import members with phones and due dates", async () => {
    await page.goto(`${BASE}/dashboard/members`, { waitUntil: "networkidle" });
    await pageSanity("Members");
    await page.getByRole("button", { name: /^import$/i }).first().click();
    const csv = [
      "Name,Phone,Plan,Start date,Amount paid",
      `Robot Overdue,9000000001,Monthly,${ddmmyyyy(istDate(-40))},800`,
      `Robot Paidup,9000000002,Monthly,${ddmmyyyy(istDate(-5))},800`,
    ].join("\n");
    await page.locator("#member-import-paste").fill(csv);
    await page.getByRole("button", { name: /^check /i }).click();
    await page.getByRole("button", { name: /^import \d+/i }).click();
    await page.getByText(/\d+ \w+ added/i).first().waitFor();
    check("Import with phones: both added", await page.getByText(/2 \w+ added/i).count() > 0);
    await clickFirst([page.getByRole("button", { name: /^done$/i })]);
  });

  await step("Fees due lists the overdue member", async () => {
    await page.goto(`${BASE}/dashboard/collections`, { waitUntil: "networkidle" });
    const info = await pageSanity("Fees due");
    check("Fees due: shows the member whose month ran out 10 days ago", /robot overdue/i.test(info.text));
    check("Fees due: does not list the member who paid 5 days ago as overdue", !/robot paidup[\s\S]{0,80}overdue/i.test(info.text));
  }, { critical: false });

  for (const [name, path] of [
    ["WhatsApp reminders page", "/dashboard/reminders"],
    ["Payments page", "/dashboard/payments"],
    ["Plans page", "/dashboard/plans"],
    ["Plan and billing page", "/dashboard/billing"],
    ["Send your data page", "/dashboard/upload"],
    ["Settings page", "/dashboard/settings"],
  ]) {
    await step(name, async () => {
      const res = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      check(`${name}: opens`, res && res.status() < 400, res ? `HTTP ${res.status()}` : "no response");
      await pageSanity(name);
    }, { critical: false });
  }

  await step("Home after real members", async () => {
    await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
    const info = await pageSanity("Home (with dues)");
    check("Home: shows someone needs to pay", !/everyone is paid up/i.test(info.text), "Home says everyone is paid up although Robot Overdue owes");
  }, { critical: false });
}
catch (err) {
  // A critical step failed; the rest depends on it. Already recorded.
  if (!String(err?.message).startsWith("stop:")) {
    report.ok = false;
    report.steps.push({ name: currentStep, ok: false, ms: 0, error: String(err?.message || err).slice(0, 400) });
  }
}

check("No browser errors during the journey", report.consoleErrors.length === 0, report.consoleErrors.slice(0, 3).map(e => `${e.step}: ${e.text}`).join(" | "));
check("No server errors (5xx) during the journey", report.serverErrors.length === 0, report.serverErrors.slice(0, 3).map(e => `${e.step}: ${e.status} ${e.url}`).join(" | "));

await browser.close();

if (!KEEP) {
  if (!TOKEN) {
    report.cleanup = { ok: false, error: "MEMBERBOOK_ADMIN_TOKEN not set; robot account left in place" };
  }
  else {
    try {
      const res = await fetch(`${BASE}/api/admin/robot/cleanup`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({}),
      });
      const body = await res.json().catch(() => ({}));
      report.cleanup = res.ok ? { ok: true, ...body } : { ok: false, status: res.status, error: body?.statusMessage || body?.message };
    }
    catch (err) {
      report.cleanup = { ok: false, error: String(err?.message || err) };
    }
  }
}

report.finishedAt = new Date().toISOString();
report.totalMs = new Date(report.finishedAt) - new Date(report.startedAt);
writeFileSync(join(OUT, "journey.json"), JSON.stringify(report, null, 2));

const failedChecks = report.checks.filter(c => !c.ok);
const failedSteps = report.steps.filter(s => !s.ok);
console.log(`Journey robot (${TYPE}) on ${BASE}: ${report.ok ? "PASS" : "FAIL"} in ${(report.totalMs / 1000).toFixed(0)}s`);
for (const s of report.steps) console.log(`  ${s.ok ? "ok  " : "FAIL"} ${s.name} (${(s.ms / 1000).toFixed(1)}s)${s.error ? ` - ${s.error}` : ""}`);
for (const c of failedChecks) console.log(`  CHECK FAILED: ${c.name}${c.detail ? ` - ${c.detail}` : ""}`);
if (report.cleanup) console.log(`  clean-up: ${report.cleanup.ok ? `deleted ${report.cleanup.rows} rows` : `NOT done (${report.cleanup.error || report.cleanup.status})`}`);
process.exit(report.ok && !failedSteps.length ? 0 : 1);
