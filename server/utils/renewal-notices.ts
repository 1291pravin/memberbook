import { sql } from "drizzle-orm";
import { db } from "@nuxthub/db";

/**
 * Email the owner when a renewal bill for a prepaid plan (Autopilot, Pro) is
 * created, PREPAID_RENEW_DAYS_BEFORE days before it runs out. Without it the
 * bill only shows on /dashboard/billing and the plan quietly pauses: an owner
 * whose trial ends never hears that paying keeps it on.
 *
 * This is a billing notice for a plan the owner already has, sent once per
 * bill, in the branded layout from support@ (sendNewEmail).
 */
const BILLING_LINK = "https://memberbook.in/dashboard/billing";

export interface RenewalNotice {
  businessName: string;
  ownerName: string | null;
  planName: string;
  amount: number; // paise
  endsOn: string; // last paid / trial day, YYYY-MM-DD
  inTrial: boolean;
  yearly: boolean;
  /** What the trial did, so the owner pays for something they've seen work. */
  results?: { sent: number; paidCount: number; paidAmount: number } | null;
}

function firstName(name: string | null | undefined) {
  const first = String(name || "").trim().split(/\s+/)[0] || "";
  return /^[\p{L}][\p{L}.'-]{1,30}$/u.test(first) ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : "";
}

function prettyDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
}

function rupees(paise: number) {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

/** "Autopilot plan" → "Autopilot" for the subject line. */
function shortPlan(name: string) {
  return name.replace(/\s+plan$/i, "");
}

export function renewalNoticeSubject(n: RenewalNotice) {
  const plan = shortPlan(n.planName);
  return n.inTrial
    ? `Your free ${plan} trial for ${n.businessName} ends on ${prettyDate(n.endsOn)}`
    : `${plan} for ${n.businessName} renews on ${prettyDate(n.endsOn)}`;
}

export function renewalNoticeText(n: RenewalNotice) {
  const hi = firstName(n.ownerName);
  const plan = shortPlan(n.planName);
  const price = `${rupees(n.amount)} a ${n.yearly ? "year" : "month"}`;
  const opening = n.inTrial
    ? `Your free ${plan} trial for ${n.businessName} ends on ${prettyDate(n.endsOn)}. To keep automatic WhatsApp fee reminders going after that, pay ${price} by UPI.`
    : `${plan} for ${n.businessName} is paid until ${prettyDate(n.endsOn)}. To keep automatic WhatsApp fee reminders going, pay ${price} by UPI.`;
  const r = n.inTrial ? n.results : null;
  const results = r && r.sent > 0
    ? r.paidCount > 0
      ? `So far in your trial, MemberBook sent ${r.sent} WhatsApp reminder${r.sent === 1 ? "" : "s"} for you, and ${r.paidCount} member${r.paidCount === 1 ? "" : "s"} paid ${rupees(r.paidAmount)} after one.`
      : `So far in your trial, MemberBook sent ${r.sent} WhatsApp reminder${r.sent === 1 ? "" : "s"} for you.`
    : null;
  return [
    hi ? `Hi ${hi},` : "Hello,",
    opening,
    ...(results ? [results] : []),
    "Open your MemberBook plan page, scan the QR code or tap Pay with UPI, then enter the UPI reference number. We confirm it within a day.",
    `[Pay ${rupees(n.amount)} by UPI](${BILLING_LINK})`,
    `If you don't pay, nothing is charged: automatic reminders just pause, and you can still send reminders yourself on the Free plan.`,
    "Any questions? Just reply to this email.",
  ].join("\n\n");
}

/** The first owner's email and name for a business. */
async function ownerOf(orgId: number) {
  const [row] = await db.all(sql`
    SELECT o.name AS businessName, u.email AS email, u.name AS name
    FROM organizations o
    JOIN org_memberships om ON om.org_id = o.id AND om.role = 'owner'
    JOIN users u ON u.id = om.user_id
    WHERE o.id = ${orgId} ORDER BY om.id LIMIT 1
  `) as { businessName: string; email: string | null; name: string | null }[];
  return row ?? null;
}

function deliverable(email: string | null | undefined): email is string {
  return !!email && /@/.test(email) && !/\.invalid$/i.test(email);
}

export async function sendRenewalNotice(orgId: number, n: Omit<RenewalNotice, "businessName" | "ownerName">) {
  try {
    const owner = await ownerOf(orgId);
    if (!owner || !deliverable(owner.email) || /test/i.test(owner.businessName)) return false;
    let results: RenewalNotice["results"] = null;
    if (n.inTrial) {
      try {
        const { month } = await getOwnerReminderReport(orgId);
        results = { sent: month.sent, paidCount: month.paidCount, paidAmount: month.paidAmount };
      }
      catch (err) {
        console.error(`[renewal-notices] results for org ${orgId}`, err);
      }
    }
    const notice: RenewalNotice = { ...n, results, businessName: owner.businessName, ownerName: owner.name };
    const res = await sendNewEmail({ to: owner.email, name: owner.name, subject: renewalNoticeSubject(notice), text: renewalNoticeText(notice), by: "system" });
    return Boolean(res?.ok);
  }
  catch (err) {
    console.error(`[renewal-notices] org ${orgId}`, err);
    return false;
  }
}

/**
 * A paid plan or trial ran out unpaid: automatic reminders have stopped. Tell the
 * owner once the day after, and once a week later, with how many members owe
 * money right now (who would have been reminded). Billing notice, not a pitch.
 */
export interface LapseNotice {
  businessName: string;
  ownerName: string | null;
  planName: string;
  amount: number; // paise
  endedOn: string; // last paid / trial day
  wasTrial: boolean;
  owing: number; // members with a fee due or overdue now
  amountOwed: number; // paise
}

export function lapseNoticeSubject(n: LapseNotice) {
  return n.owing > 0
    ? `${n.owing} member${n.owing === 1 ? "" : "s"} at ${n.businessName} owe fees, and automatic reminders are off`
    : `Automatic fee reminders for ${n.businessName} are off`;
}

export function lapseNoticeText(n: LapseNotice) {
  const hi = firstName(n.ownerName);
  const plan = shortPlan(n.planName);
  const ended = n.wasTrial ? `Your free ${plan} trial ended on ${prettyDate(n.endedOn)}` : `${plan} ran out on ${prettyDate(n.endedOn)}`;
  return [
    hi ? `Hi ${hi},` : "Hello,",
    `${ended}, so MemberBook has stopped sending WhatsApp fee reminders for ${n.businessName}.`,
    ...(n.owing > 0 ? [`Right now ${n.owing} member${n.owing === 1 ? " owes" : "s owe"} ${rupees(n.amountOwed)} in fees. With ${plan} on, each of them gets a reminder with a pay link to your own UPI.`] : []),
    `To switch reminders back on, pay ${rupees(n.amount)} by UPI on your plan page. They restart the day we confirm it.`,
    `[Pay ${rupees(n.amount)} by UPI](${BILLING_LINK})`,
    "Nothing is charged if you don't. You can still send reminders yourself from Fees due on the Free plan. Any questions? Just reply to this email.",
  ].join("\n\n");
}

export async function sendLapseNotice(orgId: number, n: Omit<LapseNotice, "businessName" | "ownerName" | "owing" | "amountOwed">) {
  try {
    const owner = await ownerOf(orgId);
    if (!owner || !deliverable(owner.email) || /test/i.test(owner.businessName)) return false;
    let owing = 0;
    let amountOwed = 0;
    try {
      const items = (await getCollections(orgId, 0)).filter(i => i.daysLate >= 0);
      owing = new Set(items.map(i => i.memberId)).size;
      amountOwed = items.reduce((sum, i) => sum + (i.amount || 0), 0);
    }
    catch (err) {
      console.error(`[renewal-notices] owing for org ${orgId}`, err);
    }
    const notice: LapseNotice = { ...n, owing, amountOwed, businessName: owner.businessName, ownerName: owner.name };
    const res = await sendNewEmail({ to: owner.email, name: owner.name, subject: lapseNoticeSubject(notice), text: lapseNoticeText(notice), by: "system" });
    return Boolean(res?.ok);
  }
  catch (err) {
    console.error(`[renewal-notices] lapse org ${orgId}`, err);
    return false;
  }
}
