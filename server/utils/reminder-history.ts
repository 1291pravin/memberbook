import { sql } from "drizzle-orm";
import { db } from "@nuxthub/db";

export interface ReminderHistoryItem {
  id: number;
  createdAt: string;
  memberId: number;
  memberName: string;
  photoKey: string | null;
  phoneLast4: string | null;
  /** Full number with country code (owner's own page only; the admin card shows phoneLast4). */
  phone: string | null;
  kind: string;
  channel: string; // whatsapp_api (sent by MemberBook), whatsapp_link (owner's own WhatsApp)
  via: string | null;
  status: string;
  error: string | null;
  sentBy: string | null; // owner/staff name; null = automatic
  amount: number; // paise
  body: string;
  /** true when the text was rebuilt from the template (rows logged before the text was stored) */
  bodyRebuilt: boolean;
  replies: Array<{ at: string; body: string }>;
  /** 1 for the first reminder for this fee, 2 for the second, and so on. */
  seq: number;
  paidAfter: { at: string; date: string; amount: number } | null;
  /** What the member did on the pay link after this reminder (and before the next one for the same fee). */
  payPage: PayPageActivity | null;
}

type Row = {
  id: number; created_at: string; member_id: number; subscription_id: number; member_name: string; member_photo: string | null; member_phone: string | null;
  kind: string; channel: string; via: string | null; status: string; error: string | null;
  sent_by_name: string | null; sent_by: number | null; amount: number; body: string | null;
  plan_name: string | null; start_date: string | null; end_date: string | null; seq: number | null;
};

function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty!, tm! - 1, td!) - Date.UTC(fy!, fm! - 1, fd!)) / 86400000);
}

/** IST calendar day of an ISO timestamp. */
function istDay(iso: string): string {
  return new Date(new Date(iso).getTime() + 330 * 60000).toISOString().slice(0, 10);
}

/**
 * Best rebuild of what an older reminder said, from the same template the sender
 * used and the subscription as it is now (instalment splits are not rebuilt).
 */
function rebuildBody(r: Row, org: { name: string; type: string }): string {
  if (!r.plan_name || !r.end_date || !r.start_date) return "(message text not stored)";
  const kind = r.kind === "due" ? "due" : "renewal";
  const dueDate = kind === "due" ? r.start_date : r.end_date;
  const item = { kind, planName: r.plan_name, amount: Number(r.amount), dueDate, daysLate: daysBetween(dueDate, istDay(r.created_at)), memberName: r.member_name } as const;
  if (r.channel === "whatsapp_api" && r.via === "own") {
    const p = reminderParts(item, org);
    const what = kind === "due" ? `${p.what} balance` : `${p.what} renewal`;
    const when = kind === "due"
      ? item.daysLate < 0 ? `on ${formatShortDate(dueDate)}` : "now"
      : item.daysLate > 0
        ? `now (it was due on ${formatShortDate(addDaysToDate(dueDate, 1))})`
        : item.daysLate === 0 ? "tomorrow" : `on ${formatShortDate(addDaysToDate(dueDate, 1))}`;
    return fillTemplate(REMINDER_V1_BODY, [p.name, org.name, what, when, formatRupees(item.amount)]);
  }
  const v = reminderV2Parts(item, org);
  return fillTemplate(REMINDER_V2_BODY, [v.name, v.orgName, v.emoji, v.what, v.amount, v.due]);
}

/** Fee reminders a business has sent, newest first, with replies and payments that followed. */
export async function getReminderHistory(orgId: number, limit = 200): Promise<ReminderHistoryItem[]> {
  const [org] = await db.all<{ name: string; type: string }>(sql`SELECT name, type FROM organizations WHERE id = ${orgId}`);
  if (!org) return [];

  const rows = await db.all<Row>(sql`
    SELECT r.id, r.created_at, r.member_id, r.subscription_id, m.name AS member_name, m.photo_key AS member_photo, m.phone AS member_phone,
      r.kind, r.channel, r.via, r.status, r.error, r.sent_by, u.name AS sent_by_name, r.amount, r.body,
      sp.name AS plan_name, ms.start_date, ms.end_date,
      -- Which reminder this is for this fee: earlier ones that went out, plus this one.
      1 + (SELECT COUNT(*) FROM reminder_logs r2
        WHERE r2.org_id = r.org_id AND r2.subscription_id = r.subscription_id AND r2.kind = r.kind
          AND r2.status != 'failed' AND r2.created_at < r.created_at) AS seq
    FROM reminder_logs r
    JOIN members m ON m.id = r.member_id
    LEFT JOIN users u ON u.id = r.sent_by
    LEFT JOIN member_subscriptions ms ON ms.id = r.subscription_id
    LEFT JOIN subscription_plans sp ON sp.id = ms.plan_id
    WHERE r.org_id = ${orgId} AND r.kind IN ('due', 'renewal')
    ORDER BY r.created_at DESC
    LIMIT ${limit}
  `);
  if (!rows.length) return [];

  const oldest = rows[rows.length - 1]!.created_at;
  const phones = [...new Set(rows.map(r => normalizeIndianPhone(r.member_phone)).filter((p): p is string => !!p))];
  const memberIds = [...new Set(rows.map(r => r.member_id))];

  // Replies land in MemberBook's inbox (only for reminders from MemberBook's number).
  const replies = phones.length
    ? (await selectInChunks(phones, chunk => db.all<{ phone: string; body: string; created_at: string }>(sql`
        SELECT phone, body, created_at FROM whatsapp_messages
        WHERE direction = 'in' AND created_at >= ${oldest} AND phone IN (${sql.join(chunk.map(p => sql`${p}`), sql`, `)})
        ORDER BY created_at`)))
    : [];
  const payments = await selectInChunks(memberIds, chunk => db.all<{ member_id: number; amount: number; date: string; created_at: string }>(sql`
    SELECT member_id, amount, date, created_at FROM payments
    WHERE org_id = ${orgId} AND created_at >= ${oldest} AND member_id IN (${sql.join(chunk.map(id => sql`${id}`), sql`, `)})
    ORDER BY created_at`));

  // Pay link steps for these fees. Tracking started 5 Dec 2026; earlier reminders show none.
  const subIds = [...new Set(rows.map(r => Number(r.subscription_id)).filter(Boolean))];
  const linkEvents = await payLinkEventsFor(orgId, subIds, oldest);
  // Each reminder owns the steps up to the next reminder for the same fee.
  const nextAt = new Map<number, string>();
  const lastOfFee = new Map<string, string>();
  for (const r of rows) { // newest first; a failed reminder never reached them
    if (r.status === "failed") continue;
    const key = `${r.subscription_id}|${r.kind}`;
    const later = lastOfFee.get(key);
    if (later) nextAt.set(Number(r.id), later);
    lastOfFee.set(key, r.created_at);
  }

  const week = 7 * 86400000;
  return rows.map((r) => {
    const phone = normalizeIndianPhone(r.member_phone);
    const t = new Date(r.created_at).getTime();
    const inWindow = (at: string) => {
      const x = new Date(at).getTime();
      return x >= t && x - t <= week;
    };
    // Recorded after the reminder AND dated on or after its day: an old payment
    // typed in late (e.g. cash taken on the 16th, entered today) doesn't count.
    const remindedOn = istDay(r.created_at);
    // A payment dated after the day it was entered is a typo (e.g. 1 Jan for 2 Dec): skip it.
    const paid = payments.find(p => p.member_id === r.member_id && inWindow(p.created_at) && String(p.date) >= remindedOn
      && String(p.date) <= addDaysToDate(istDay(p.created_at), 1));
    return {
      id: Number(r.id),
      createdAt: r.created_at,
      memberId: Number(r.member_id),
      memberName: r.member_name,
      photoKey: r.member_photo,
      phoneLast4: phone ? phone.slice(-4) : null,
      phone,
      kind: r.kind,
      channel: r.channel,
      via: r.via,
      status: r.status,
      error: r.error,
      sentBy: r.sent_by ? (r.sent_by_name || "Owner") : null,
      amount: Number(r.amount),
      body: r.body || rebuildBody(r, org),
      bodyRebuilt: !r.body,
      replies: phone && r.channel === "whatsapp_api"
        ? replies.filter(m => m.phone === phone && inWindow(m.created_at)).slice(0, 3).map(m => ({ at: m.created_at, body: m.body }))
        : [],
      seq: Number(r.seq ?? 1),
      paidAfter: paid ? { at: paid.created_at, date: String(paid.date), amount: Number(paid.amount) } : null,
      payPage: r.status === "failed" ? null : summarizePayPage(linkEvents.filter((e) => {
        if (Number(e.subscription_id) !== Number(r.subscription_id) || e.kind !== r.kind) return false;
        const x = new Date(e.created_at).getTime();
        const end = nextAt.get(Number(r.id));
        return x >= t && x - t <= week && (!end || e.created_at < end);
      })),
    };
  });
}
