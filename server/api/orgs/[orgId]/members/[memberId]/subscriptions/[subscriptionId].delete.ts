import { and, eq, inArray } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const memberId = Number(getRouterParam(event, "memberId"));
  const subscriptionId = Number(getRouterParam(event, "subscriptionId"));

  if (!Number.isInteger(memberId) || memberId <= 0) {
    throw createError({ statusCode: 400, statusMessage: "Invalid member ID" });
  }
  if (!Number.isInteger(subscriptionId) || subscriptionId <= 0) {
    throw createError({ statusCode: 400, statusMessage: "Invalid subscription ID" });
  }

  const [subscription] = await db.select().from(schema.memberSubscriptions).where(and(
    eq(schema.memberSubscriptions.id, subscriptionId),
    eq(schema.memberSubscriptions.memberId, memberId),
    eq(schema.memberSubscriptions.orgId, access.orgId),
  )).limit(1);
  if (!subscription) throw createError({ statusCode: 404, statusMessage: "Subscription not found" });

  // One batch, children first: pay links (and what members did on them) and
  // reminder logs point at the fee period, so the period can't go before them.
  await db.batch([
    db.update(schema.payments).set({ subscriptionId: null }).where(and(
      eq(schema.payments.subscriptionId, subscriptionId),
      eq(schema.payments.orgId, access.orgId),
    )),
    db.delete(schema.payLinkEvents).where(and(
      eq(schema.payLinkEvents.orgId, access.orgId),
      inArray(schema.payLinkEvents.linkId, db.select({ id: schema.paymentLinks.id }).from(schema.paymentLinks)
        .where(and(eq(schema.paymentLinks.subscriptionId, subscriptionId), eq(schema.paymentLinks.orgId, access.orgId)))),
    )),
    db.delete(schema.paymentLinks).where(and(
      eq(schema.paymentLinks.subscriptionId, subscriptionId),
      eq(schema.paymentLinks.orgId, access.orgId),
    )),
    db.delete(schema.reminderLogs).where(and(
      eq(schema.reminderLogs.subscriptionId, subscriptionId),
      eq(schema.reminderLogs.orgId, access.orgId),
    )),
    db.delete(schema.subscriptionInstalments).where(and(
      eq(schema.subscriptionInstalments.subscriptionId, subscriptionId),
      eq(schema.subscriptionInstalments.orgId, access.orgId),
    )),
    db.delete(schema.memberSubscriptions).where(and(
      eq(schema.memberSubscriptions.id, subscriptionId),
      eq(schema.memberSubscriptions.orgId, access.orgId),
    )),
  ]);
  return { success: true };
});
