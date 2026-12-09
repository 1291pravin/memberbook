import { and, eq, gte, sql } from "drizzle-orm";

/**
 * Send the thank-you with the PDF receipt for one payment, right after the
 * owner switched receipts on from the prompt shown when it was recorded.
 * Once per payment: a receipt already sent for it since it was recorded is not sent again.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const paymentId = Number(getRouterParam(event, "paymentId"));
  if (!Number.isInteger(paymentId) || paymentId <= 0) throw createError({ statusCode: 400, statusMessage: "Invalid payment" });

  const [payment] = await db.select({ id: schema.payments.id, memberId: schema.payments.memberId, subscriptionId: schema.payments.subscriptionId, createdAt: schema.payments.createdAt })
    .from(schema.payments)
    .where(and(eq(schema.payments.id, paymentId), eq(schema.payments.orgId, access.orgId)))
    .limit(1);
  if (!payment) throw createError({ statusCode: 404, statusMessage: "Payment not found" });
  if (!payment.subscriptionId) return { sent: false, reason: "no subscription" };

  const [already] = await db.select({ n: sql<number>`count(*)` }).from(schema.reminderLogs).where(and(
    eq(schema.reminderLogs.orgId, access.orgId),
    eq(schema.reminderLogs.subscriptionId, payment.subscriptionId),
    eq(schema.reminderLogs.kind, "receipt"),
    gte(schema.reminderLogs.createdAt, payment.createdAt),
  ));
  if (Number(already?.n ?? 0) > 0) return { sent: true, already: true };

  return await sendThankYouReceipt(access.orgId, paymentId);
});
