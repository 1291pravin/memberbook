import { sql } from "drizzle-orm";
import { getBusinessRows, type BusinessRow } from "./business-health";
import { OWNER_EMAIL_TEST_ORGS } from "./owner-emails";

/**
 * The daily health watch: where real owners get stuck and what is breaking,
 * ranked so the autopilot run (docs/autopilot.md) knows what to fix first.
 * Read-only. Served at GET /api/admin/health-watch.
 */

/** Businesses that never count: Pravin's own (2, 4) and our test businesses. */
export const WATCH_EXCLUDED_ORGS = [2, 4, ...OWNER_EMAIL_TEST_ORGS];

/**
 * Owner addresses that belong to the team, not customers: Pravin's Gmail and its
 * +aliases (his own test businesses 43-45 were counted as stuck owners) and
 * anything at memberbook.in or robot.memberbook.invalid.
 */
export function isTeamEmail(email: string | null | undefined) {
  const e = String(email || "").trim().toLowerCase();
  return /^1291pravin(\+[^@]*)?@gmail\.com$/.test(e) || /@(robot\.)?memberbook\.(in|invalid)$/.test(e);
}

export type Severity = "high" | "medium" | "low";

export interface WatchIssue {
  id: string;
  severity: Severity;
  title: string;
  /** How many owners (or errors) it hits. */
  count: number;
  /** What it means for the owner, and where to start looking in the code. */
  why: string;
  examples: Array<Record<string, unknown>>;
}

export interface OrgJourney {
  id: number;
  name: string;
  type: string;
  createdAt: string;
  realMembers: number;
  withPhone: number;
  withDueDate: number;
  plans: number;
  upiSet: boolean;
  autoReminders: boolean;
  activeDaysTotal: number;
  lastUploadStatus: string | null;
  /** The furthest step this business reached. */
  reached: JourneyStep;
  /** The next step it has not done, or null when fully set up. */
  stuckAt: JourneyStep | null;
}

export const JOURNEY_STEPS = [
  "signed_up",
  "business_created",
  "members_loaded",
  "phones_and_due_dates",
  "upi_set",
  "reminders_on",
  "came_back",
] as const;
export type JourneyStep = typeof JOURNEY_STEPS[number];

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

const n = (v: unknown) => Number(v ?? 0) || 0;

function isoAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60000).toISOString();
}

export function journeyFor(o: Pick<OrgJourney, "realMembers" | "withPhone" | "withDueDate" | "upiSet" | "autoReminders" | "activeDaysTotal">): { reached: JourneyStep; stuckAt: JourneyStep | null } {
  const done: Record<JourneyStep, boolean> = {
    signed_up: true,
    business_created: true,
    members_loaded: o.realMembers > 0,
    // Half or more with a phone and a due date: enough for Fees due and reminders to mean something.
    phones_and_due_dates: o.realMembers > 0 && o.withPhone * 2 >= o.realMembers && o.withDueDate * 2 >= o.realMembers,
    upi_set: o.upiSet,
    reminders_on: o.autoReminders,
    came_back: o.activeDaysTotal >= 2,
  };
  let reached: JourneyStep = "signed_up";
  for (const step of JOURNEY_STEPS) {
    if (!done[step]) return { reached, stuckAt: step };
    reached = step;
  }
  return { reached, stuckAt: null };
}

export async function getHealthWatch(opts: { days?: number } = {}) {
  const days = Math.max(1, Math.min(90, opts.days ?? 28));
  const since = isoAgo(days * 1440);
  const excluded = new Set(WATCH_EXCLUDED_ORGS);

  const all = await getBusinessRows();
  const real = all.filter(b => !b.isTest && !excluded.has(b.id) && !isTeamEmail(b.ownerEmail) && !/^robot test/i.test(b.name));
  const recent = real.filter(b => b.createdAt >= since);

  // Members with a phone and with any membership period (a due date), real members only.
  const memberStats = recent.length
    ? await db.all(sql`
        SELECT m.org_id,
          SUM(CASE WHEN m.phone IS NOT NULL AND trim(m.phone) != '' THEN 1 ELSE 0 END) AS with_phone,
          SUM(CASE WHEN EXISTS (SELECT 1 FROM member_subscriptions s WHERE s.member_id = m.id AND s.status != 'cancelled') THEN 1 ELSE 0 END) AS with_due
        FROM members m
        JOIN organizations o ON o.id = m.org_id
        WHERE m.org_id IN (${sql.join(recent.map(b => sql`${b.id}`), sql`, `)})
          AND m.id NOT IN (SELECT CAST(value AS INTEGER) FROM json_each(COALESCE(o.demo_data_ids, '{}'), '$.memberIds'))
        GROUP BY m.org_id
      `) as Array<Record<string, unknown>>
    : [];
  const statsByOrg = new Map(memberStats.map(r => [n(r.org_id), r]));

  const journeys: OrgJourney[] = recent.map((b: BusinessRow) => {
    const s = statsByOrg.get(b.id);
    const base = {
      id: b.id,
      name: b.name,
      type: b.type,
      createdAt: b.createdAt,
      realMembers: b.realMembers,
      withPhone: n(s?.with_phone),
      withDueDate: n(s?.with_due),
      plans: b.plans,
      upiSet: b.upiSet,
      autoReminders: b.autoReminders,
      activeDaysTotal: b.activeDaysTotal,
      lastUploadStatus: b.lastUploadStatus,
    };
    return { ...base, ...journeyFor(base) };
  });

  // Signups who never created a business (robots and test addresses left out).
  const [noBusiness] = await db.all(sql`
    SELECT COUNT(*) AS c, group_concat(u.id) AS ids FROM users u
    WHERE u.created_at >= ${since}
      AND u.email NOT LIKE '%.invalid'
      AND lower(u.email) NOT LIKE '1291pravin%@gmail.com'
      AND lower(u.email) NOT LIKE '%@memberbook.in'
      AND NOT EXISTS (SELECT 1 FROM org_memberships m WHERE m.user_id = u.id)
  `) as Array<Record<string, unknown>>;
  const signups = recent.length + n(noBusiness?.c);

  const funnel = JOURNEY_STEPS.map((step, i) => ({
    step,
    count: step === "signed_up"
      ? signups
      : journeys.filter(j => JOURNEY_STEPS.indexOf(j.reached) >= i).length,
  }));

  const issues: WatchIssue[] = [];
  const pick = (list: OrgJourney[]) => list.slice(0, 5).map(j => ({ orgId: j.id, name: j.name, type: j.type, createdAt: j.createdAt.slice(0, 10), members: j.realMembers, withPhone: j.withPhone, withDueDate: j.withDueDate, upload: j.lastUploadStatus }));

  const stuck = (step: JourneyStep) => journeys.filter(j => j.stuckAt === step);
  const dayOld = (j: OrgJourney) => j.createdAt <= isoAgo(1440);

  const noMembers = stuck("members_loaded").filter(dayOld);
  if (noMembers.length) {
    issues.push({
      id: "no_members", severity: noMembers.length >= 3 ? "high" : "medium", count: noMembers.length,
      title: `${noMembers.length} new ${noMembers.length === 1 ? "business has" : "businesses have"} no members a day after signing up`,
      why: "The owner never got their list in. Look at onboarding (app/pages/onboarding, DataUploadForm, MemberImportPanel) for where they stop.",
      examples: pick(noMembers),
    });
  }
  const namesOnly = stuck("phones_and_due_dates");
  if (namesOnly.length) {
    issues.push({
      id: "missing_phones_or_due_dates", severity: "high", count: namesOnly.length,
      title: `${namesOnly.length} ${namesOnly.length === 1 ? "business has" : "businesses have"} members but most lack a phone or due date`,
      why: "Fees due and reminders stay empty, so the app looks useless (the Krishna case, org 51). Check Home's 'One step left' card and the upload results screen.",
      examples: pick(namesOnly),
    });
  }
  const noUpi = stuck("upi_set").filter(dayOld);
  if (noUpi.length) {
    issues.push({
      id: "no_upi", severity: "low", count: noUpi.length,
      title: `${noUpi.length} set-up ${noUpi.length === 1 ? "business has" : "businesses have"} no UPI ID, so reminders can't carry a pay link`,
      why: "Owners with members and due dates but no UPI ID. Check how the UPI step is offered after setup.",
      examples: pick(noUpi),
    });
  }
  const noReturn = journeys.filter(j => j.realMembers > 0 && j.activeDaysTotal < 2 && j.createdAt <= isoAgo(3 * 1440));
  if (noReturn.length) {
    issues.push({
      id: "no_return", severity: "medium", count: noReturn.length,
      title: `${noReturn.length} ${noReturn.length === 1 ? "owner" : "owners"} with members never came back after day one`,
      why: "They loaded data but saw no reason to return. Check what Home shows them and the day-one emails (server/utils/owner-emails.ts).",
      examples: pick(noReturn),
    });
  }
  if (n(noBusiness?.c) > 0) {
    issues.push({
      id: "signup_no_business", severity: n(noBusiness?.c) >= 3 ? "high" : "medium", count: n(noBusiness?.c),
      title: `${n(noBusiness?.c)} ${n(noBusiness?.c) === 1 ? "person" : "people"} signed up but never created a business`,
      why: "They stopped on 'What do you run?' (app/pages/onboarding/index.vue) or got an error there.",
      examples: String(noBusiness?.ids ?? "").split(",").filter(Boolean).slice(0, 5).map(id => ({ userId: Number(id) })),
    });
  }

  // Uploads: stuck in the queue, or failed.
  const uploads = await db.all(sql`
    SELECT u.id, u.org_id, u.status, u.message, u.created_at FROM data_uploads u
    WHERE (u.status IN ('pending', 'processing') AND u.created_at <= ${isoAgo(60)})
       OR (u.status = 'failed' AND u.created_at >= ${isoAgo(14 * 1440)})
    ORDER BY u.id DESC LIMIT 50
  `) as Array<Record<string, unknown>>;
  const realUploads = uploads.filter(u => !excluded.has(n(u.org_id)) && real.some(b => b.id === n(u.org_id)));
  const waiting = realUploads.filter(u => u.status !== "failed");
  if (waiting.length) {
    issues.push({
      id: "upload_waiting", severity: "high", count: waiting.length,
      title: `${waiting.length} owner ${waiting.length === 1 ? "upload has" : "uploads have"} waited over an hour to be loaded`,
      why: "The uploads AI run did not pick them up (server/utils/ai-runs.ts, /admin/setup).",
      examples: waiting.slice(0, 5).map(u => ({ uploadId: n(u.id), orgId: n(u.org_id), status: u.status, createdAt: u.created_at })),
    });
  }
  const failed = realUploads.filter(u => u.status === "failed");
  if (failed.length) {
    issues.push({
      id: "upload_failed", severity: "medium", count: failed.length,
      title: `${failed.length} owner ${failed.length === 1 ? "upload" : "uploads"} failed in the last 14 days`,
      why: "Read each message: is it the owner's file, or something the loader should handle?",
      examples: failed.slice(0, 5).map(u => ({ uploadId: n(u.id), orgId: n(u.org_id), message: String(u.message ?? "").slice(0, 160) })),
    });
  }

  // Reminder sends that failed this week, grouped by error.
  const reminderFails = await db.all(sql`
    SELECT COALESCE(error, '(no error text)') AS error, COUNT(*) AS c, COUNT(DISTINCT org_id) AS orgs
    FROM reminder_logs
    WHERE status = 'failed' AND created_at >= ${isoAgo(7 * 1440)}
      AND org_id NOT IN (${sql.join(WATCH_EXCLUDED_ORGS.map(id => sql`${id}`), sql`, `)})
    GROUP BY 1 ORDER BY c DESC LIMIT 5
  `) as Array<Record<string, unknown>>;
  const failCount = reminderFails.reduce((a, r) => a + n(r.c), 0);
  if (failCount) {
    issues.push({
      id: "reminder_failures", severity: failCount >= 10 ? "high" : "medium", count: failCount,
      title: `${failCount} WhatsApp ${failCount === 1 ? "reminder" : "reminders"} failed this week`,
      why: "Group by error: 131026 = not on WhatsApp (owner's data), anything else may be ours (server/utils/whatsapp-cloud.ts, reminder-run.ts).",
      examples: reminderFails.map(r => ({ error: String(r.error).slice(0, 160), count: n(r.c), businesses: n(r.orgs) })),
    });
  }

  // Errors real people hit in the last 24 hours.
  const errors = await db.all(sql`
    SELECT source, path, message, COUNT(*) AS c, COUNT(DISTINCT org_id) AS orgs, MAX(created_at) AS last_at, MAX(status) AS status
    FROM app_errors
    WHERE created_at >= ${isoAgo(1440)}
      AND (org_id IS NULL OR org_id NOT IN (${sql.join(WATCH_EXCLUDED_ORGS.map(id => sql`${id}`), sql`, `)}))
    GROUP BY source, path, message ORDER BY c DESC LIMIT 15
  `) as Array<Record<string, unknown>>;
  for (const source of ["server", "client"] as const) {
    const list = errors.filter(e => e.source === source);
    const total = list.reduce((a, e) => a + n(e.c), 0);
    if (!total) continue;
    issues.push({
      id: `${source}_errors`, severity: source === "server" ? "high" : "medium", count: total,
      title: `${total} ${source === "server" ? "server errors (5xx)" : "browser errors"} in the last 24 hours`,
      why: "Each row is a path and message from app_errors. Reproduce, then fix the cause.",
      examples: list.slice(0, 6).map(e => ({ path: e.path, message: String(e.message).slice(0, 200), count: n(e.c), businesses: n(e.orgs), status: e.status ?? null, lastAt: e.last_at })),
    });
  }

  // "I have paid" claims nobody confirmed for 3+ days.
  const claims = real.filter(b => b.claimsWaiting > 0 && (b.daysSinceActive ?? 99) >= 3);
  if (claims.length) {
    issues.push({
      id: "claims_unconfirmed", severity: "low", count: claims.length,
      title: `${claims.length} ${claims.length === 1 ? "business has" : "businesses have"} "I have paid" claims waiting and the owner hasn't opened the app in 3+ days`,
      why: "Reminders stay paused on those members. Is the claim email reaching them (emailOwnerAboutPaidClaim)?",
      examples: claims.slice(0, 5).map(b => ({ orgId: b.id, name: b.name, claims: b.claimsWaiting })),
    });
  }

  issues.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.count - a.count);

  return {
    generatedAt: new Date().toISOString(),
    days,
    funnel,
    issues,
    status: issues.some(i => i.severity === "high") ? "red" : issues.length ? "amber" : "green",
    recentBusinesses: journeys.map(j => ({ id: j.id, name: j.name, type: j.type, createdAt: j.createdAt.slice(0, 10), members: j.realMembers, withPhone: j.withPhone, withDueDate: j.withDueDate, reached: j.reached, stuckAt: j.stuckAt })),
  };
}
