import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

/**
 * Sending automatic reminders within Cloudflare's per-invocation limit.
 *
 * The Workers Free plan allows 50 external subrequests (fetch calls) per
 * invocation, and every WhatsApp send is one. On 30 Nov 2026 a gym with 54
 * reminders lost the last 6 to "Too many subrequests". So each run sends at
 * most `budget` messages; when it stops early it marks the day as unfinished
 * and the every-10-minutes cron (task reminders:continue) carries on until
 * everything due today has gone out. Members already tried today are skipped by
 * the one-per-member-per-day check, so a run can safely repeat.
 */

/** Sends allowed in the 09:00 IST run (it also runs billing, digest and trial emails). */
export const DAILY_RUN_SEND_BUDGET = 30;
/** Sends allowed per every-10-minutes run (it also runs outreach, up to 12 emails, and inbox checks). */
export const CONTINUE_RUN_SEND_BUDGET = 25;
/** Fetches kept back for template status look-ups (cached per isolate, but may be cold). */
const TEMPLATE_LOOKUP_RESERVE = 3;

const PENDING_KEY = "reminders_pending_day";
const LOCK_KEY = "reminders_run_lock";
const LOCK_TTL_MS = 5 * 60000;
/** A send that failed before reaching WhatsApp (e.g. the subrequest limit) is retried after this long. */
export const SYSTEM_FAIL_RETRY_MS = 3600000;

export interface ReminderRunResult {
  orgs: number;
  sent: number;
  failed: number;
  memberMessages: number;
  /** true when the budget ran out before everything due today was sent */
  more: boolean;
}

/** One run at a time: the 09:00 cron and the every-10-minutes cron can overlap. */
export async function takeReminderRunLock(): Promise<boolean> {
  const now = new Date();
  const stale = new Date(now.getTime() - LOCK_TTL_MS).toISOString();
  const rows = await db.all<{ key: string }>(sql`
    INSERT INTO app_settings (key, value, updated_at) VALUES (${LOCK_KEY}, ${now.toISOString()}, ${now.toISOString()})
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    WHERE app_settings.value < ${stale}
    RETURNING key`);
  return rows.length > 0;
}

export async function releaseReminderRunLock() {
  await db.delete(schema.appSettings).where(eq(schema.appSettings.key, LOCK_KEY));
}

/** Did an earlier run today stop at its budget with reminders still to send? */
export async function remindersPendingToday(): Promise<boolean> {
  const [row] = await db.select({ value: schema.appSettings.value }).from(schema.appSettings)
    .where(eq(schema.appSettings.key, PENDING_KEY)).limit(1);
  return row?.value === todayIST();
}

async function setPending(more: boolean) {
  if (more) {
    const now = new Date().toISOString();
    await db.insert(schema.appSettings).values({ key: PENDING_KEY, value: todayIST(), updatedAt: now })
      .onConflictDoUpdate({ target: schema.appSettings.key, set: { value: todayIST(), updatedAt: now } });
  }
  else {
    await db.delete(schema.appSettings).where(eq(schema.appSettings.key, PENDING_KEY));
  }
}

/**
 * Send what is due today (fee reminders, then birthday and miss-you notes) for
 * every business with automatic reminders on, up to `budget` WhatsApp sends.
 */
export async function runReminderSends(budget: number): Promise<ReminderRunResult> {
  const orgs = await db.select({ id: schema.organizations.id })
    .from(schema.organizations)
    .where(and(eq(schema.organizations.autoRemindersEnabled, true), isNotNull(schema.organizations.upiId)));

  let left = Math.max(0, budget - TEMPLATE_LOOKUP_RESERVE);
  const out: ReminderRunResult = { orgs: orgs.length, sent: 0, failed: 0, memberMessages: 0, more: false };

  for (const { id } of orgs) {
    const org = await getOrgCollectionSettings(id);
    if (!org?.upiId) continue;
    // The owner paused reminders (birthday and miss-you notes pause with them).
    if (remindersPaused(org)) continue;
    const sending = await reminderSending(id);
    if (!sending.available || sending.blocked) continue;
    // The free trial stops at its allowance. Paid months keep sending past it
    // and the extras are billed next month (generateExtraReminderBills), as the
    // plan promises; 200 a day per business stays as a safety limit.
    const cap = sending.usage?.kind === "trial" ? Math.max(0, sending.usage.limit - sending.usage.used) : 200;

    // The owner's schedule: first reminder `reminderStartDay` days after the fee
    // is due, then every `reminderGapDays` days, `reminderMaxCount` in all.
    const gapMs = org.reminderGapDays * 86400000 - 3600000; // an hour of slack for cron jitter
    const samples = await sampleMemberIds(id);
    const items = (await getCollections(id, reminderHorizon(org))).filter(i => !samples.has(i.memberId));
    // One fee reminder per member per day: a member with an old balance and a
    // renewal coming up would otherwise get two messages the same morning.
    const remindedToday = new Set(items
      .filter(i => i.lastAttemptAt && Date.now() - new Date(i.lastAttemptAt).getTime() < 20 * 3600000)
      .map(i => i.memberId));
    const due = items.filter((i) => {
      const ok = normalizeIndianPhone(i.memberPhone)
        && !i.claimedAt
        && !i.remindersStopped
        && reminderStartReached(i, org.reminderStartDay)
        && i.remindersSent < org.reminderMaxCount
        && !remindedToday.has(i.memberId)
        && (!i.lastAttemptAt || Date.now() - new Date(i.lastAttemptAt).getTime() >= gapMs)
        // A send that failed on our side (never reached WhatsApp) is retried after an hour, not 3 days.
        && (!i.lastSystemFailAt || Date.now() - new Date(i.lastSystemFailAt).getTime() >= SYSTEM_FAIL_RETRY_MS);
      if (ok) remindedToday.add(i.memberId);
      return ok;
    }).slice(0, Math.min(200, cap));

    const toSend = due.slice(0, left);
    if (toSend.length < due.length) out.more = true;

    let orgSent = 0;
    if (toSend.length > 0) {
      await ensurePaymentLinks(id, toSend);
      for (const item of toSend) {
        const result = await sendCloudReminder(item, org, null, sending.sender);
        left--;
        if (result.ok) {
          out.sent++;
          orgSent++;
        }
        else out.failed++;
      }
    }

    // Birthday wishes and "we miss you" notes: MemberBook's number only (the
    // templates live there), within what's left of the month's allowance.
    if (sending.via === "memberbook" && (org.birthdayWishes || org.missYouMessages)) {
      const allowed = Math.min(50, cap - orgSent, left);
      if (allowed <= 0) {
        out.more = true;
      }
      else {
        const extra = await sendMemberMessages(org, allowed).catch((err) => {
          console.error(`[reminders] member messages org=${id}`, err);
          return { sent: 0, failed: 0 };
        });
        left -= extra.sent + extra.failed;
        out.memberMessages += extra.sent;
        out.failed += extra.failed;
        // Hit the per-run limit: there may be more notes for this business.
        if (extra.sent >= allowed) out.more = true;
      }
    }
    if (left <= 0) {
      // Out of budget; the businesses after this one wait for the next run.
      if (orgs.findIndex(o => o.id === id) < orgs.length - 1) out.more = true;
      break;
    }
  }

  await setPending(out.more);
  return out;
}
