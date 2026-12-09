import type { H3Event } from "h3";
import { sql } from "drizzle-orm";
import { db } from "@nuxthub/db";
import { payLinkStillOwedSql } from "./collections";

/**
 * The owner's own view of their WhatsApp reminders (/dashboard/reminders):
 * how much of the month's allowance is used, money recorded after reminders,
 * every reminder with its delivery ticks, and what members replied.
 * Built on getReminderHistory (the admin card's data).
 */

const APP = "https://memberbook.in";
/** How far back the page lists reminders. */
const LIST_DAYS = 60;
/** Pay link opens and UPI taps are recorded from this IST day. */
export const PAY_TRACKING_SINCE = "2026-12-05";

export async function getOwnerReminderReport(orgId: number) {
  const [sending, history, org, stoppedRows] = await Promise.all([
    reminderSending(orgId),
    getReminderHistory(orgId, 400),
    getOrgCollectionSettings(orgId),
    db.all<{ id: number; name: string; photo_key: string | null }>(sql`
      SELECT id, name, photo_key FROM members
      WHERE org_id = ${orgId} AND reminders_stopped_at IS NOT NULL AND status = 'active'
      ORDER BY name LIMIT 200`),
  ]);
  const stoppedIds = new Set(stoppedRows.map(m => m.id));
  // Members who tapped "I have paid" and the owner hasn't confirmed yet.
  const claimRows = await db.all<{ member_id: number; claimed_at: string }>(sql`
    SELECT l.member_id, MAX(l.claimed_at) AS claimed_at FROM payment_links l
    WHERE l.org_id = ${orgId} AND l.claimed_at IS NOT NULL AND ${payLinkStillOwedSql("l")} GROUP BY l.member_id`);
  const claims = new Map(claimRows.map(c => [c.member_id, c.claimed_at]));
  const listFrom = new Date(Date.now() - LIST_DAYS * 86400000).toISOString();
  // Only reminders MemberBook sent by WhatsApp: tap-to-send ones went from the
  // owner's own phone, have no ticks, and would make the counts not add up.
  const reminders = history.filter(r => r.createdAt >= listFrom && r.channel === "whatsapp_api");
  // Newest reminder per member (history is newest first).
  const firstOfMember = new Map<number, number>();
  for (const r of reminders) if (!firstOfMember.has(r.memberId)) firstOfMember.set(r.memberId, r.id);

  // The same period the allowance is counted over: the whole free trial, or
  // this IST month on a paid plan (or the business's own number).
  const period = sending.usage
    ? { since: sending.usage.since, kind: sending.usage.kind }
    : { since: monthStartIST(), kind: "month" as const };
  const istIso = (d: string) => new Date(`${d}T00:00:00+05:30`).toISOString();
  const periodFrom = istIso(period.since);

  function summarize(list: typeof reminders) {
    const count = (...st: string[]) => list.filter(r => st.includes(r.status)).length;
    // A member can get up to 3 reminders before paying: count each payment once.
    // A failed reminder never reached them, so a payment after it isn't the reminder's doing.
    const paid = new Map<string, number>();
    for (const r of list) if (r.paidAfter && r.status !== "failed") paid.set(`${r.memberId}|${r.paidAfter.at}`, r.paidAfter.amount);
    return {
      total: list.length,
      sent: list.length - count("failed"),
      waiting: count("sent"),
      delivered: count("delivered", "read"),
      read: count("read"),
      failed: count("failed"),
      replied: list.filter(r => r.replies.length).length,

      paidCount: new Set([...paid.keys()].map(k => k.split("|")[0])).size,
      paidAmount: [...paid.values()].reduce((sum, x) => sum + x, 0),
    };
  }
  const month = summarize(reminders.filter(r => r.createdAt >= periodFrom));
  // From reminder to payment, once per member: read it, opened the pay link,
  // opened their UPI app, paid. Only reminders since pay link tracking began.
  const funnelSince = [period.since, PAY_TRACKING_SINCE].sort().at(-1)!;
  const funnelList = reminders.filter(r => r.createdAt >= istIso(funnelSince) && r.status !== "failed");
  const membersWhere = (fn: (r: typeof reminders[number]) => unknown) => new Set(funnelList.filter(fn).map(r => r.memberId)).size;
  const payLinkFunnel = {
    since: funnelSince,
    reminded: membersWhere(() => true),
    read: membersWhere(r => r.status === "read"),
    opened: membersWhere(r => r.payPage?.opens),
    upi: membersWhere(r => r.payPage && (r.payPage.upiOpens || r.payPage.payTaps)),
    paid: membersWhere(r => r.paidAfter),
  };
  // Last calendar month, so the 1st doesn't wipe what the owner saw yesterday.
  const thisMonth = monthStartIST();
  const lastMonthStart = addDaysToDate(thisMonth, -1).slice(0, 8) + "01";
  const previous = period.kind === "month"
    ? summarize(reminders.filter(r => r.createdAt >= istIso(lastMonthStart) && r.createdAt < istIso(thisMonth)))
    : null;

  const nextMonth = addDaysToDate(monthStartIST(), 32).slice(0, 8) + "01";
  return {
    via: sending.via,
    usage: sending.usage,
    blocked: sending.blocked,
    trialUntil: sending.trialUntil ?? null,
    paidUntil: sending.paidUntil,
    resetsOn: nextMonth,
    period,
    month,
    previous: previous && previous.total ? { label: new Date(`${lastMonthStart}T12:00:00+05:30`).toLocaleDateString("en-IN", { month: "long", timeZone: "Asia/Kolkata" }), ...previous } : null,
    listDays: LIST_DAYS,
    payLinkFunnel,
    saysPaidCount: claims.size,
    // The owner's reminder settings (the card at the top of the page).
    schedule: {
      autoOn: !!org?.autoRemindersEnabled,
      startDay: org?.reminderStartDay ?? 0,
      maxCount: org?.reminderMaxCount ?? MAX_AUTO_REMINDERS,
      gapDays: org?.reminderGapDays ?? AUTO_REMINDER_GAP_DAYS,
      pausedUntil: org && remindersPaused(org) ? org.remindersPausedUntil : null,
      // Thank-you with the PDF receipt on WhatsApp when a payment is recorded.
      thankYouReceipts: !!org?.thankYouReceipts,
    },
    stoppedMembers: stoppedRows.map(m => ({ id: m.id, name: m.name, photoKey: m.photo_key })),
    reminders: reminders.map(r => ({
      id: r.id,
      createdAt: r.createdAt,
      memberId: r.memberId,
      memberName: r.memberName,
      photoKey: r.photoKey,
      phone: r.phone,
      kind: r.kind,
      channel: r.channel,
      via: r.via,
      status: r.status,
      error: r.error,
      sentBy: r.sentBy,
      amount: r.amount,
      body: r.body,
      replies: r.replies,
      seq: r.seq,
      paidAfter: r.paidAfter,
      payPage: r.payPage,
      stopped: stoppedIds.has(r.memberId),
      // Only the newest reminder per member carries the claim (it's one claim, not one per reminder).
      saysPaidAt: !r.paidAfter && claims.has(r.memberId) && firstOfMember.get(r.memberId) === r.id ? claims.get(r.memberId)! : null,
    })),
  };
}

function firstName(name: string | null | undefined) {
  const first = String(name || "").trim().split(/\s+/)[0] || "";
  return /^[\p{L}][\p{L}.'-]{1,30}$/u.test(first) ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : "";
}

export function reminderReplyEmailText(opts: { ownerName: string | null; businessName: string; memberName: string; memberPhone: string; reply: string }) {
  const hi = firstName(opts.ownerName);
  const reply = opts.reply.replace(/\s+/g, " ").trim().slice(0, 500);
  return [
    hi ? `Hi ${hi},` : "Hello,",
    `${opts.memberName} replied to the WhatsApp fee reminder we sent for ${opts.businessName}:`,
    `"${reply}"`,
    `[Reply on WhatsApp](https://wa.me/${opts.memberPhone})`,
    `[See all your reminders](${APP}/dashboard/reminders)`,
    "The reply came to MemberBook's WhatsApp number, so tap Reply to answer from your own WhatsApp.",
  ].join("\n\n");
}

/**
 * A member wrote to MemberBook's number within 7 days of a fee reminder from it:
 * email the business's owners, at most once per member every 6 hours.
 */
export async function emailOwnerAboutReminderReply(phone: string, body: string, receivedAt: string, messageId: number) {
  const last10 = phone.slice(-10);
  if (!/^\d{10}$/.test(last10)) return;
  const since = new Date(new Date(receivedAt).getTime() - 7 * 86400000).toISOString();
  const rows = await db.all<{ org_id: number; member_name: string; member_phone: string | null; org_name: string }>(sql`
    SELECT r.org_id, m.name AS member_name, m.phone AS member_phone, o.name AS org_name
    FROM reminder_logs r
    JOIN members m ON m.id = r.member_id
    JOIN organizations o ON o.id = r.org_id
    WHERE r.channel = 'whatsapp_api' AND r.via = 'memberbook' AND r.kind IN ('due', 'renewal')
      AND r.status != 'failed' AND r.created_at >= ${since} AND r.created_at <= ${receivedAt}
      AND m.phone LIKE ${`%${last10}`}
    ORDER BY r.created_at DESC
    LIMIT 5`);
  const hit = rows.find(r => normalizeIndianPhone(r.member_phone) === phone);
  if (!hit) return;

  const throttleFrom = new Date(new Date(receivedAt).getTime() - 6 * 3600000).toISOString();
  const [earlier] = await db.all<{ n: number }>(sql`
    SELECT COUNT(*) AS n FROM whatsapp_messages
    WHERE phone = ${phone} AND direction = 'in' AND id != ${messageId}
      AND created_at >= ${throttleFrom} AND created_at <= ${receivedAt}`);
  if (Number(earlier?.n ?? 0) > 0) return;

  const owners = await db.all<{ email: string | null; name: string | null }>(sql`
    SELECT u.email, u.name FROM org_memberships om JOIN users u ON u.id = om.user_id
    WHERE om.org_id = ${hit.org_id} AND om.role = 'owner'`);
  for (const o of owners) {
    if (!o.email || !/@/.test(o.email) || /\.invalid$/i.test(o.email)) continue;
    await sendNewEmail({
      to: o.email,
      name: o.name,
      subject: `${hit.member_name} replied to your fee reminder`,
      text: reminderReplyEmailText({ ownerName: o.name, businessName: hit.org_name, memberName: hit.member_name, memberPhone: phone, reply: body }),
      by: "system",
    });
  }
}

/** Run after the webhook responds, never failing it. */
export function emailOwnerAboutReminderReplySoon(event: H3Event, phone: string, body: string, receivedAt: string, messageId: number) {
  runSoon(event, emailOwnerAboutReminderReply(phone, body, receivedAt, messageId).catch(err => console.error("[reminder-reply-email]", err)));
}

/** Finish a job after the response is sent (Cloudflare waitUntil). */
export function runSoon(event: H3Event, job: Promise<unknown>) {
  const ctx = event.context.cloudflare?.context as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
  if (ctx?.waitUntil) ctx.waitUntil(job);
  else if (typeof event.waitUntil === "function") event.waitUntil(job);
}

export function paidClaimEmailText(opts: { ownerName: string | null; businessName: string; memberName: string; what: string; amount: string; at: string }) {
  const hi = firstName(opts.ownerName);
  return [
    hi ? `Hi ${hi},` : "Hello,",
    `${opts.memberName} tapped "I have paid" on the pay link for ${opts.amount} (${opts.what}) at ${opts.at}.`,
    "Please check your UPI app or bank for the money. Once you see it, tap Confirm paid so it's recorded and their receipt is right.",
    `[Check and confirm](${APP}/dashboard/collections)`,
    "Until you confirm, MemberBook stops sending them reminders for this fee. If the money hasn't come, tap Not received and the reminders start again.",
  ].join("\n\n");
}

/** A member tapped "I have paid": email the business's owners once for that pay link. */
export async function emailOwnerAboutPaidClaim(c: { orgId: number; memberName: string; planName: string; kind: string; amount: number; claimedAt: string }) {
  const rows = await db.all<{ email: string | null; name: string | null; org_name: string }>(sql`
    SELECT u.email, u.name, o.name AS org_name FROM org_memberships om
    JOIN users u ON u.id = om.user_id JOIN organizations o ON o.id = om.org_id
    WHERE om.org_id = ${c.orgId} AND om.role = 'owner'`);
  const at = new Date(c.claimedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const what = `${c.planName} ${c.kind === "renewal" ? "renewal" : "balance"}`;
  for (const o of rows) {
    if (!o.email || !/@/.test(o.email) || /\.invalid$/i.test(o.email)) continue;
    await sendNewEmail({
      to: o.email,
      name: o.name,
      subject: `${c.memberName} says they paid ${formatRupees(c.amount)}. Please confirm`,
      text: paidClaimEmailText({ ownerName: o.name, businessName: o.org_name, memberName: c.memberName, what, amount: formatRupees(c.amount), at }),
      by: "system",
    });
  }
}
