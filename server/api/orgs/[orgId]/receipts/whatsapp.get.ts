import { and, eq } from "drizzle-orm";

/**
 * Can this business send the thank-you with the PDF receipt on WhatsApp, and
 * is it switched on? Used by the prompt shown after a payment is recorded.
 * Receipts go from MemberBook's number only, so they need the Autopilot or Pro
 * plan (paid or in its trial) and are part of its monthly message allowance.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const paymentId = Number(getQuery(event).paymentId);
  const [settings, sending, payment] = await Promise.all([
    getOrgCollectionSettings(access.orgId),
    reminderSending(access.orgId),
    Number.isInteger(paymentId) && paymentId > 0
      ? db.select({ subscriptionId: schema.payments.subscriptionId, phone: schema.members.phone })
          .from(schema.payments)
          .innerJoin(schema.members, eq(schema.members.id, schema.payments.memberId))
          .where(and(eq(schema.payments.id, paymentId), eq(schema.payments.orgId, access.orgId)))
          .limit(1).then(r => r[0] ?? null)
      : null,
  ]);
  const canSend = sending.available && sending.via === "memberbook" && !sending.blocked;
  return {
    on: !!settings?.thankYouReceipts,
    canSend,
    // Why it can't send: on the Free plan / own number (no receipt template) / plan unpaid or trial allowance used up.
    reason: canSend ? null : sending.needsAddOn ? "plan" : sending.via === "own" ? "own_number" : sending.blocked ?? "unavailable",
    isOwner: access.role === "owner",
    // Whether this payment can get one: receipts need a membership period and a phone number.
    payment: payment
      ? { why: !payment.subscriptionId ? "no_membership" : !normalizeIndianPhone(payment.phone) ? "no_phone" : null }
      : null,
  };
});
