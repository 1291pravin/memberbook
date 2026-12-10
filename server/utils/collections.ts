import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import type { WhatsAppSender } from "./whatsapp-cloud";

/** Renewals that lapsed longer ago than this are treated as churned, not chased. */
export const LAPSED_WINDOW_DAYS = 30;
/** Default number of automatic reminders per fee; the owner can pick 1 to 5. */
export const MAX_AUTO_REMINDERS = 3;
/** Default days between two automatic reminders for the same fee; the owner can pick 2 to 7. */
export const AUTO_REMINDER_GAP_DAYS = 3;
/** When the first reminder goes, in days after the fee is due: 2 days before, on the day, or a day after. */
export const REMINDER_START_DAY_CHOICES = [-2, 0, 1] as const;
export const REMINDER_MAX_COUNT_RANGE = [1, 5] as const;
export const REMINDER_GAP_DAYS_RANGE = [2, 7] as const;
/** remindersPausedUntil value meaning "paused until the owner resumes". */
export const PAUSED_INDEFINITELY = "9999-12-31";

export type CollectionKind = "due" | "renewal";

export interface CollectionItem {
  key: string;
  kind: CollectionKind;
  memberId: number;
  memberName: string;
  memberPhone: string | null;
  subscriptionId: number;
  planName: string;
  amount: number; // paise
  /** renewal: the last day of the current period; due: the period's start date */
  dueDate: string;
  /** Days past dueDate (negative = still upcoming). */
  daysLate: number;
  overdue: boolean;
  remindersSent: number;
  lastRemindedAt: string | null;
  /**
   * Includes sends WhatsApp rejected, so automatic retries keep their gap. A
   * send that never reached WhatsApp (our own error, such as Cloudflare's
   * subrequest limit) is in lastSystemFailAt instead.
   */
  lastAttemptAt: string | null;
  /** Last send that failed before reaching WhatsApp (retried sooner). */
  lastSystemFailAt: string | null;
  claimedAt: string | null;
  payToken: string | null;
  /** The owner stopped automatic reminders for this member. */
  remindersStopped: boolean;
}

export interface OrgCollectionSettings {
  id: number;
  name: string;
  type: string;
  upiId: string | null;
  upiPayeeName: string | null;
  autoRemindersEnabled: boolean;
  reminderDaysBefore: number;
  thankYouReceipts: boolean;
  birthdayWishes: boolean;
  missYouMessages: boolean;
  reminderStartDay: number;
  reminderMaxCount: number;
  reminderGapDays: number;
  remindersPausedUntil: string | null;
}

export async function getOrgCollectionSettings(orgId: number): Promise<OrgCollectionSettings | null> {
  const [org] = await db
    .select({
      id: schema.organizations.id,
      name: schema.organizations.name,
      type: schema.organizations.type,
      upiId: schema.organizations.upiId,
      upiPayeeName: schema.organizations.upiPayeeName,
      autoRemindersEnabled: schema.organizations.autoRemindersEnabled,
      reminderDaysBefore: schema.organizations.reminderDaysBefore,
      thankYouReceipts: schema.organizations.thankYouReceipts,
      birthdayWishes: schema.organizations.birthdayWishes,
      missYouMessages: schema.organizations.missYouMessages,
      reminderStartDay: schema.organizations.reminderStartDay,
      reminderMaxCount: schema.organizations.reminderMaxCount,
      reminderGapDays: schema.organizations.reminderGapDays,
      remindersPausedUntil: schema.organizations.remindersPausedUntil,
    })
    .from(schema.organizations)
    .where(eq(schema.organizations.id, orgId))
    .limit(1);
  return org ?? null;
}

/** Automatic reminders are paused for the business today (IST). */
export function remindersPaused(org: Pick<OrgCollectionSettings, "remindersPausedUntil">, today = todayIST()): boolean {
  return !!org.remindersPausedUntil && org.remindersPausedUntil > today;
}

/**
 * The day the member is asked to pay: a balance is due on its due date; a
 * renewal on the day after the paid period ends (the last day is paid for).
 */
export function payDueDate(item: Pick<CollectionItem, "kind" | "dueDate">): string {
  return item.kind === "renewal" ? addDaysToDate(item.dueDate, 1) : item.dueDate;
}

/** Has the owner's chosen start day for the first reminder arrived for this fee? */
export function reminderStartReached(item: Pick<CollectionItem, "kind" | "dueDate">, startDay: number, today = todayIST()): boolean {
  return daysBetween(payDueDate(item), today) >= startDay;
}

/** Collections must look this far ahead for the first reminder to be found on time. */
export function reminderHorizon(org: Pick<OrgCollectionSettings, "reminderDaysBefore" | "reminderStartDay">): number {
  return Math.max(org.reminderDaysBefore, -Math.min(0, org.reminderStartDay));
}

function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty!, tm! - 1, td!) - Date.UTC(fy!, fm! - 1, fd!)) / 86400000);
}

/**
 * Everyone who owes this org money right now, plus renewals coming up in the
 * next `daysBefore` days. Only active members are included.
 *
 * - "due": a non-cancelled subscription (started on or before today) with an unpaid balance.
 * - "renewal": the member's latest subscription is fully paid and ends within
 *   `daysBefore` days, or ended in the last LAPSED_WINDOW_DAYS days without a renewal.
 */
export async function getCollections(orgId: number, daysBefore: number): Promise<CollectionItem[]> {
  const today = todayIST();
  const horizon = addDaysToDate(today, daysBefore);
  const lapsedCutoff = addDaysToDate(today, -LAPSED_WINDOW_DAYS);
  const oldestDue = addDaysToDate(today, -90);

  const [dueRows, renewalRows] = await Promise.all([
    db.all<{
      subscription_id: number; member_id: number; member_name: string; member_phone: string | null;
      plan_name: string; start_date: string; pending: number; sub_amount: number; stopped: string | null;
    }>(sql`
      SELECT ms.id AS subscription_id, m.id AS member_id, m.name AS member_name, m.phone AS member_phone, m.reminders_stopped_at AS stopped,
        sp.name AS plan_name, ms.start_date, ms.amount AS sub_amount,
        ms.amount - COALESCE((SELECT SUM(p.amount) FROM payments p
          WHERE p.subscription_id = ms.id AND p.org_id = ms.org_id), 0) AS pending
      FROM member_subscriptions ms
      JOIN members m ON m.id = ms.member_id AND m.org_id = ms.org_id
      JOIN subscription_plans sp ON sp.id = ms.plan_id
      WHERE ms.org_id = ${orgId}
        AND ms.status != 'cancelled'
        AND m.status = 'active'
        AND ms.start_date <= ${today}
        AND ms.end_date >= ${oldestDue}
      GROUP BY ms.id
      HAVING pending > 0
    `),
    db.all<{
      subscription_id: number; member_id: number; member_name: string; member_phone: string | null;
      plan_name: string; plan_price: number; plan_active: number; amount: number; end_date: string; stopped: string | null;
    }>(sql`
      SELECT ms.id AS subscription_id, m.id AS member_id, m.name AS member_name, m.phone AS member_phone, m.reminders_stopped_at AS stopped,
        sp.name AS plan_name, sp.price AS plan_price, sp.active AS plan_active, ms.amount, ms.end_date
      FROM member_subscriptions ms
      JOIN members m ON m.id = ms.member_id AND m.org_id = ms.org_id
      JOIN subscription_plans sp ON sp.id = ms.plan_id
      WHERE ms.org_id = ${orgId}
        AND ms.status != 'cancelled'
        AND m.status = 'active'
        AND ms.amount <= COALESCE((SELECT SUM(p.amount) FROM payments p
          WHERE p.subscription_id = ms.id AND p.org_id = ms.org_id), 0)
        AND ms.end_date BETWEEN ${lapsedCutoff} AND ${horizon}
        -- The member's latest period by end date: an older period entered later
        -- (history typed in after the current one) must not look like a renewal due.
        AND NOT EXISTS (
          SELECT 1 FROM member_subscriptions ms2
          WHERE ms2.member_id = ms.member_id AND ms2.org_id = ms.org_id AND ms2.status != 'cancelled'
            AND ms2.id != ms.id
            AND (ms2.end_date > ms.end_date OR (ms2.end_date = ms.end_date AND ms2.id > ms.id))
        )
    `),
  ]);

  // Instalment plans: only the part due by the horizon is asked for.
  const plans = dueRows.length ? await instalmentsFor(orgId, dueRows.map(r => r.subscription_id)) : new Map();

  const items: CollectionItem[] = [];
  for (const r of dueRows) {
    let amount = Number(r.pending);
    let dueDate = r.start_date;
    const plan = plans.get(r.subscription_id);
    if (plan?.length) {
      const due = instalmentDue(plan, Number(r.sub_amount) - amount, horizon);
      if (!due) continue;
      amount = due.amount;
      dueDate = due.dueDate;
    }
    const daysLate = daysBetween(dueDate, today);
    items.push({
      key: `due:${r.subscription_id}`,
      kind: "due",
      memberId: r.member_id,
      memberName: r.member_name,
      memberPhone: r.member_phone,
      subscriptionId: r.subscription_id,
      planName: r.plan_name,
      amount,
      dueDate,
      daysLate,
      overdue: daysLate >= 0,
      remindersSent: 0,
      lastRemindedAt: null,
      lastAttemptAt: null,
      lastSystemFailAt: null,
      claimedAt: null,
      payToken: null,
      remindersStopped: !!r.stopped,
    });
  }
  for (const r of renewalRows) {
    const amount = r.plan_active && r.plan_price > 0 ? Number(r.plan_price) : Number(r.amount);
    if (amount <= 0) continue; // free plans have nothing to collect
    const daysLate = daysBetween(r.end_date, today);
    items.push({
      key: `renewal:${r.subscription_id}`,
      kind: "renewal",
      memberId: r.member_id,
      memberName: r.member_name,
      memberPhone: r.member_phone,
      subscriptionId: r.subscription_id,
      planName: r.plan_name,
      // Renew at today's plan price; fall back to what they paid last time.
      amount,
      dueDate: r.end_date,
      daysLate,
      // The last day of the period is still paid for; it's overdue from the day after.
      overdue: daysLate > 0,
      remindersSent: 0,
      lastRemindedAt: null,
      lastAttemptAt: null,
      lastSystemFailAt: null,
      claimedAt: null,
      payToken: null,
      remindersStopped: !!r.stopped,
    });
  }

  if (items.length === 0) return items;

  const subscriptionIds = [...new Set(items.map(i => i.subscriptionId))];
  const [logRows, linkRows] = await Promise.all([
    selectInChunks(subscriptionIds, ids => db
      .select({
        subscriptionId: schema.reminderLogs.subscriptionId,
        kind: schema.reminderLogs.kind,
        count: sql<number>`SUM(CASE WHEN ${schema.reminderLogs.status} != 'failed' THEN 1 ELSE 0 END)`,
        last: sql<string | null>`MAX(CASE WHEN ${schema.reminderLogs.status} != 'failed' THEN ${schema.reminderLogs.createdAt} END)`,
        // WhatsApp's own rejections carry its numeric error code (e.g. "131026 ...");
        // anything else (a thrown error, "0: Too many subrequests") never reached it.
        lastAttempt: sql<string | null>`MAX(CASE WHEN ${schema.reminderLogs.status} != 'failed' OR ${schema.reminderLogs.error} GLOB '[1-9]*' THEN ${schema.reminderLogs.createdAt} END)`,
        lastSystemFail: sql<string | null>`MAX(CASE WHEN ${schema.reminderLogs.status} = 'failed' AND (${schema.reminderLogs.error} IS NULL OR ${schema.reminderLogs.error} NOT GLOB '[1-9]*') THEN ${schema.reminderLogs.createdAt} END)`,
      })
      .from(schema.reminderLogs)
      .where(and(
        eq(schema.reminderLogs.orgId, orgId),
        inArray(schema.reminderLogs.subscriptionId, ids),
      ))
      .groupBy(schema.reminderLogs.subscriptionId, schema.reminderLogs.kind)),
    selectInChunks(subscriptionIds, ids => db
      .select()
      .from(schema.paymentLinks)
      .where(and(
        eq(schema.paymentLinks.orgId, orgId),
        inArray(schema.paymentLinks.subscriptionId, ids),
      ))),
  ]);

  const logsByKey = new Map(logRows.map(l => [`${l.kind}:${l.subscriptionId}`, l]));
  const linksByKey = new Map(linkRows.map(l => [`${l.kind}:${l.subscriptionId}`, l]));

  for (const item of items) {
    const log = logsByKey.get(item.key);
    if (log) {
      item.remindersSent = Number(log.count ?? 0);
      item.lastRemindedAt = log.last;
      item.lastAttemptAt = log.lastAttempt;
      item.lastSystemFailAt = log.lastSystemFail;
    }
    const link = linksByKey.get(item.key);
    if (link && link.status === "open") {
      item.payToken = link.token;
      item.claimedAt = link.claimedAt;
      openLinkAmounts.set(item, link.amount);
    }
  }

  // Overdue first (most late at the top), then upcoming renewals soonest first.
  items.sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.daysLate - a.daysLate);
  return items;
}

// Amount stored on each item's open pay link, as read by getCollections, so
// ensurePaymentLinks doesn't have to read the links again.
const openLinkAmounts = new WeakMap<CollectionItem, number>();

// D1 allows at most 100 bound parameters per statement.
export async function selectInChunks<I, T>(ids: I[], run: (chunk: I[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 90) {
    out.push(...await run(ids.slice(i, i + 90)));
  }
  return out;
}

export function generateToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Make sure every item has an open pay link with the current amount, and fill
 * in item.payToken. A link that was marked paid is reopened if money is owed again.
 */
export async function ensurePaymentLinks(orgId: number, items: CollectionItem[]): Promise<void> {
  const now = new Date().toISOString();
  const missing = items.filter(i => !i.payToken);
  if (missing.length > 0) {
    // Links for these may exist with status "paid" (e.g. a payment was later deleted);
    // reopen them rather than inserting duplicates.
    const ids = [...new Set(missing.map(i => i.subscriptionId))];
    const existing = await selectInChunks(ids, chunk => db
      .select()
      .from(schema.paymentLinks)
      .where(and(eq(schema.paymentLinks.orgId, orgId), inArray(schema.paymentLinks.subscriptionId, chunk))));
    const existingByKey = new Map(existing.map(l => [`${l.kind}:${l.subscriptionId}`, l]));

    const toInsert: typeof schema.paymentLinks.$inferInsert[] = [];
    const reopens: Promise<unknown>[] = [];
    for (const item of missing) {
      const link = existingByKey.get(item.key);
      if (link) {
        reopens.push(db.update(schema.paymentLinks)
          .set({ status: "open", amount: item.amount, claimedAt: null, paidAt: null, updatedAt: now })
          .where(eq(schema.paymentLinks.id, link.id)));
        item.payToken = link.token;
        openLinkAmounts.set(item, item.amount);
      }
      else {
        item.payToken = generateToken();
        toInsert.push({
          orgId,
          memberId: item.memberId,
          subscriptionId: item.subscriptionId,
          kind: item.kind,
          amount: item.amount,
          token: item.payToken,
          status: "open",
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    // 9 columns per row, so 10 rows stay under D1's 100-parameter limit.
    for (let i = 0; i < toInsert.length; i += 10) {
      reopens.push(db.insert(schema.paymentLinks).values(toInsert.slice(i, i + 10)).onConflictDoNothing());
    }
    await Promise.all(reopens);
  }

  // Keep amounts current (a partial payment shrinks the balance). Links read
  // by getCollections already carry their amount; only links we just created
  // or reopened need a read, to catch a lost insert race.
  const amountByToken = new Map<string, number>();
  const toCheck: string[] = [];
  for (const item of items) {
    if (!item.payToken) continue;
    const known = openLinkAmounts.get(item);
    if (known !== undefined) amountByToken.set(item.payToken, known);
    else toCheck.push(item.payToken);
  }
  if (toCheck.length > 0) {
    const links = await selectInChunks(toCheck, chunk => db
      .select({ token: schema.paymentLinks.token, amount: schema.paymentLinks.amount })
      .from(schema.paymentLinks)
      .where(inArray(schema.paymentLinks.token, chunk)));
    for (const l of links) amountByToken.set(l.token, l.amount);
  }

  const writes: Promise<unknown>[] = [];
  for (const item of items) {
    if (!item.payToken) continue;
    const current = amountByToken.get(item.payToken);
    if (current === undefined) {
      // Lost an insert race with a concurrent request; re-read the winner's token.
      writes.push(db.select({ token: schema.paymentLinks.token })
        .from(schema.paymentLinks)
        .where(and(eq(schema.paymentLinks.subscriptionId, item.subscriptionId), eq(schema.paymentLinks.kind, item.kind)))
        .limit(1)
        .then(([link]) => { item.payToken = link?.token ?? null; }));
    }
    else if (current !== item.amount) {
      writes.push(db.update(schema.paymentLinks)
        .set({ amount: item.amount, updatedAt: now })
        .where(eq(schema.paymentLinks.token, item.payToken)));
      openLinkAmounts.set(item, item.amount);
    }
  }
  await Promise.all(writes);
}

/**
 * SQL condition: the pay link `l` is still owed (a due balance not yet paid,
 * or a renewal with no later period). A link stays "open" when the owner
 * records the payment or renewal from the member page or Payments, so counts
 * of open links or "says paid" claims must check this instead of trusting status.
 */
export function payLinkStillOwedSql(alias = "l") {
  const l = sql.raw(alias);
  return sql`(
    ${l}.status = 'open'
    AND EXISTS (SELECT 1 FROM member_subscriptions s JOIN members m ON m.id = s.member_id
      WHERE s.id = ${l}.subscription_id AND s.status != 'cancelled' AND m.status = 'active'
        AND (
          (${l}.kind = 'due' AND s.amount > COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.subscription_id = s.id AND p.org_id = s.org_id), 0))
          OR (${l}.kind = 'renewal' AND NOT EXISTS (SELECT 1 FROM member_subscriptions s2
            WHERE s2.member_id = s.member_id AND s2.org_id = s.org_id AND s2.status != 'cancelled'
              AND s2.id != s.id AND (s2.end_date > s.end_date OR (s2.end_date = s.end_date AND s2.id > s.id))))
        ))
  )`;
}

/** The owner checked and the money hasn't come: forget the member's "I have paid" so reminders resume. */
export async function clearPayLinkClaim(orgId: number, subscriptionId: number, kind: CollectionKind): Promise<boolean> {
  const rows = await db.update(schema.paymentLinks)
    .set({ claimedAt: null, updatedAt: new Date().toISOString() })
    .where(and(
      eq(schema.paymentLinks.orgId, orgId),
      eq(schema.paymentLinks.subscriptionId, subscriptionId),
      eq(schema.paymentLinks.kind, kind),
      sql`${schema.paymentLinks.claimedAt} IS NOT NULL`,
    ))
    .returning({ id: schema.paymentLinks.id });
  return rows.length > 0;
}

export async function closePaymentLink(orgId: number, subscriptionId: number, kind: CollectionKind): Promise<void> {
  const now = new Date().toISOString();
  await db.update(schema.paymentLinks)
    .set({ status: "paid", paidAt: now, updatedAt: now })
    .where(and(
      eq(schema.paymentLinks.orgId, orgId),
      eq(schema.paymentLinks.subscriptionId, subscriptionId),
      eq(schema.paymentLinks.kind, kind),
    ));
}

// ---------- Formatting ----------

/** ₹1,23,456 style rupees from paise (Indian digit grouping, paise shown only if non-zero). */
export function formatRupees(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  const s = String(rupees);
  const last3 = s.slice(-3);
  const head = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = head ? `${head},${last3}` : last3;
  return `₹${grouped}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "14 Nov" from YYYY-MM-DD. */
export function formatShortDate(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m! - 1]}`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** 10-digit Indian numbers get the 91 prefix; returns null when the number is unusable. */
export function normalizeIndianPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length > 10) return `91${digits.slice(-10)}`;
  return null;
}

export const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/;

/** upi:// deep link that opens the member's UPI app with the amount filled in. */
export function buildUpiLink(opts: { upiId: string; payeeName: string; amount: number; note: string }): string {
  const params = [
    // Not URL-encoded: some UPI apps fail on "%40". UPI_ID_PATTERN only allows safe characters.
    `pa=${opts.upiId}`,
    `pn=${encodeURIComponent(opts.payeeName.slice(0, 50))}`,
    `am=${(opts.amount / 100).toFixed(2)}`,
    "cu=INR",
    `tn=${encodeURIComponent(opts.note.slice(0, 50))}`,
  ];
  return `upi://pay?${params.join("&")}`;
}

/**
 * UPI note for a MemberBook plan bill. It shows in our bank app next to the
 * payment, so a payment without a UPI reference still says whose it is.
 */
export function billNote(billId: number, businessName?: string | null) {
  const name = String(businessName || "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
  return `MemberBook #${billId}${name ? ` ${name}` : ""}`.slice(0, 50);
}

export function payPageUrl(token: string): string {
  const base = (useRuntimeConfig().public.appUrl as string) || "https://memberbook.in";
  return `${base.replace(/\/$/, "")}/pay/${token}`;
}

function periodWord(orgType: string): string {
  return orgType === "tuition" ? "fees" : "membership";
}

/** What the reminder says, as plain text parts (shared by tap-to-send and the Cloud API template). */
export function reminderParts(item: Pick<CollectionItem, "kind" | "planName" | "amount" | "dueDate" | "daysLate" | "memberName">, org: Pick<OrgCollectionSettings, "name" | "type">) {
  const what = `${item.planName} ${periodWord(org.type)}`;
  let status: string;
  if (item.kind === "due") {
    status = `${formatRupees(item.amount)} is pending for your ${what}`;
  }
  else if (item.daysLate > 0) {
    status = `your ${what} ended on ${formatShortDate(item.dueDate)}. Renewal fee: ${formatRupees(item.amount)}`;
  }
  else if (item.daysLate === 0) {
    status = `your ${what} ends today. Renewal fee: ${formatRupees(item.amount)}`;
  }
  else {
    status = `your ${what} ends on ${formatShortDate(item.dueDate)}. Renewal fee: ${formatRupees(item.amount)}`;
  }
  return { name: firstName(item.memberName), orgName: org.name, status, what };
}

/** Full WhatsApp message for tap-to-send. */
/** The reminder's lines in the v2 layout: what is due, amount and due date text. */
export function reminderV2Parts(item: Pick<CollectionItem, "kind" | "planName" | "amount" | "dueDate" | "daysLate" | "memberName">, org: Pick<OrgCollectionSettings, "name" | "type">) {
  const p = reminderParts(item, org);
  const what = item.kind === "due" ? `${p.what} balance` : `${p.what} renewal`;
  return { name: p.name, orgName: org.name, emoji: businessEmoji(org.type), what: capitalize(what), amount: formatRupees(item.amount), due: dueText(item) };
}

/**
 * The "📅 Due:" line: "Today", "Tomorrow", "5 Dec", or "28 Nov (overdue)".
 * A renewal is due the day after its paid period ends.
 */
export function dueText(item: Pick<CollectionItem, "kind" | "dueDate">, today = todayIST()): string {
  const due = payDueDate(item);
  const days = daysBetween(today, due);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return days > 0 ? formatShortDate(due) : `${formatShortDate(due)} (overdue)`;
}

/** Tap-to-send text (from the owner's own WhatsApp), in the same layout as the automatic reminder. */
export function buildReminderMessage(item: CollectionItem, org: OrgCollectionSettings): string {
  const v = reminderV2Parts(item, org);
  const lines = [
    `Hi ${v.name} 👋`,
    "",
    `This is a friendly fee reminder from *${v.orgName}*.`,
    "",
    `${v.emoji} *${v.what}*`,
    `💰 Amount: *${v.amount}*`,
    `📅 Due: *${v.due}*`,
    "",
  ];
  if (org.upiId && item.payToken) {
    lines.push("👉 Tap here to pay instantly by UPI:", payPageUrl(item.payToken));
  }
  else {
    lines.push("Please pay at the front desk on your next visit.");
  }
  lines.push("", "_If you have already paid, please ignore this message._");
  return lines.join("\n");
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function logReminder(values: typeof schema.reminderLogs.$inferInsert) {
  const [row] = await db.insert(schema.reminderLogs).values(values).returning();
  return row!;
}

/** Send one reminder through the WhatsApp Cloud API and log it. */
export async function sendCloudReminder(item: CollectionItem, org: OrgCollectionSettings, sentBy: number | null, sender?: WhatsAppSender) {
  // No sender = MemberBook's shared number, which counts toward the monthly allowance.
  const via = sender ? "own" : "memberbook";
  const to = normalizeIndianPhone(item.memberPhone);
  if (!to) return { ok: false as const, error: "No valid phone number" };
  if (!item.payToken) return { ok: false as const, error: "No pay link" };

  const p = reminderParts(item, org);
  const what = item.kind === "due" ? `${p.what} balance` : `${p.what} renewal`;
  const dueDays = daysBetween(todayIST(), payDueDate(item));
  const when = dueDays === 0 ? "today"
    : dueDays === 1 ? "tomorrow"
      : dueDays > 0 ? `on ${formatShortDate(payDueDate(item))}`
        : `now (it was due on ${formatShortDate(payDueDate(item))})`;

  // MemberBook's number: the new layout (line breaks, bold) once Meta has approved it.
  let result;
  let body: string;
  if (!sender && await useReminderV2()) {
    const v = reminderV2Parts(item, org);
    const vars: [string, string, string, string, string, string] = [v.name, v.orgName, v.emoji, v.what, v.amount, v.due];
    body = fillTemplate(REMINDER_V2_BODY, vars);
    result = await sendFeeReminderV2(to, vars, item.payToken);
  }
  else {
    const vars: [string, string, string, string, string] = [p.name, org.name, what, when, formatRupees(item.amount)];
    body = fillTemplate(REMINDER_V1_BODY, vars);
    result = await sendFeeReminderTemplate(to, vars, item.payToken, sender);
  }
  await logReminder({
    orgId: org.id,
    memberId: item.memberId,
    subscriptionId: item.subscriptionId,
    kind: item.kind,
    channel: "whatsapp_api",
    status: result.ok ? "sent" : "failed",
    amount: item.amount,
    providerMessageId: result.messageId ?? null,
    error: result.error ?? null,
    sentBy,
    via,
    body,
  });
  return result.ok ? { ok: true as const } : { ok: false as const, error: result.error };
}
