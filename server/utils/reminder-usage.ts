import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

/** UTC ISO time of midnight IST on the 1st of the current IST month. */
export function monthStartIsoIST(): string {
  return new Date(`${monthStartIST()}T00:00:00+05:30`).toISOString();
}

/**
 * Where the monthly allowance is counted from (IST date). In the free trial:
 * the whole trial, so it can't get a fresh 500 on the 1st. On a paid plan: the
 * IST calendar month, but never before the day after the trial ended (trial
 * sends are free and don't use up the first paid month).
 */
export function allowanceStart(plan: { inTrial: boolean; trialEndsOn: string | null }): { since: string; kind: "trial" | "month" } {
  if (plan.inTrial && plan.trialEndsOn) return { since: addDaysToDate(plan.trialEndsOn, -(PLAN_TRIAL_DAYS - 1)), kind: "trial" };
  const month = monthStartIST();
  const afterTrial = plan.trialEndsOn ? addDaysToDate(plan.trialEndsOn, 1) : null;
  return { since: afterTrial && afterTrial > month && afterTrial <= todayIST() ? afterTrial : month, kind: "month" };
}

/** Billable sends from MemberBook's number since an IST date (failed ones aren't billed). */
export async function sharedRemindersSince(orgId: number, sinceDate: string): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(schema.reminderLogs)
    .where(and(
      eq(schema.reminderLogs.orgId, orgId),
      eq(schema.reminderLogs.channel, "whatsapp_api"),
      eq(schema.reminderLogs.via, "memberbook"),
      sql`${schema.reminderLogs.status} != 'failed'`,
      gte(schema.reminderLogs.createdAt, new Date(`${sinceDate}T00:00:00+05:30`).toISOString()),
    ));
  return Number(row?.n ?? 0);
}

/**
 * Reminders this business sent this month from MemberBook's shared number
 * (Meta bills us for these). Failed sends aren't billed, so they don't count.
 */
export async function sharedRemindersThisMonth(orgId: number): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(schema.reminderLogs)
    .where(and(
      eq(schema.reminderLogs.orgId, orgId),
      eq(schema.reminderLogs.channel, "whatsapp_api"),
      eq(schema.reminderLogs.via, "memberbook"),
      sql`${schema.reminderLogs.status} != 'failed'`,
      gte(schema.reminderLogs.createdAt, monthStartIsoIST()),
    ));
  return Number(row?.n ?? 0);
}

/**
 * What WhatsApp reminders from MemberBook's number did for a business since
 * `sinceDate` (IST YYYY-MM-DD): reminders delivered or pending (failed ones
 * aren't billed), and fees from reminded members dated on or after a
 * reminder's day and entered within 7 days of it. Same rule as the owner's
 * /dashboard/reminders page (server/utils/reminder-history.ts). Matched by
 * member, not subscription: a renewal payment usually starts a new
 * subscription. Shown during and after the free trial.
 */
export async function reminderResultsSince(orgId: number, sinceDate: string): Promise<{ sent: number; paidCount: number; paidAmount: number }> {
  const since = new Date(`${sinceDate}T00:00:00+05:30`).toISOString();
  const [sentRows, paidRows] = await Promise.all([
    db.all(sql`SELECT COUNT(*) AS n FROM reminder_logs
      WHERE org_id = ${orgId} AND channel = 'whatsapp_api' AND via = 'memberbook'
        AND kind IN ('due', 'renewal') AND status != 'failed' AND created_at >= ${since}`),
    db.all(sql`SELECT COUNT(DISTINCT p.member_id) AS n, COALESCE(SUM(p.amount), 0) AS amount FROM payments p
      WHERE p.org_id = ${orgId} AND p.created_at >= ${since}
        AND EXISTS (SELECT 1 FROM reminder_logs r
          WHERE r.org_id = p.org_id AND r.member_id = p.member_id
            AND r.channel = 'whatsapp_api' AND r.via = 'memberbook' AND r.kind IN ('due', 'renewal') AND r.status != 'failed'
            AND r.created_at >= ${since} AND r.created_at <= p.created_at
            AND r.created_at >= strftime('%Y-%m-%dT%H:%M:%fZ', p.created_at, '-7 days')
            AND p.date >= date(r.created_at, '+330 minutes'))`),
  ]);
  const s = (sentRows as { n: number }[])[0];
  const p = (paidRows as { n: number; amount: number }[])[0];
  return { sent: Number(s?.n ?? 0), paidCount: Number(p?.n ?? 0), paidAmount: Number(p?.amount ?? 0) };
}
