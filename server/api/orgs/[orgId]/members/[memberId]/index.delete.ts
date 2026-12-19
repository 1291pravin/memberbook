import { and, eq, inArray } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);

  const memberId = Number(getRouterParam(event, "memberId"));
  if (!Number.isInteger(memberId) || memberId <= 0) {
    throw createError({ statusCode: 400, statusMessage: "Invalid member ID" });
  }

  const [member] = await db
    .select({ id: schema.members.id, photoKey: schema.members.photoKey })
    .from(schema.members)
    .where(and(eq(schema.members.id, memberId), eq(schema.members.orgId, access.orgId)))
    .limit(1);

  if (!member) {
    throw createError({ statusCode: 404, statusMessage: "Member not found" });
  }

  // Member relationships do not cascade, so remove dependent records first.
  await db.batch([
    db.delete(schema.memberSeatAssignments).where(and(
      eq(schema.memberSeatAssignments.memberId, memberId),
      eq(schema.memberSeatAssignments.orgId, access.orgId),
    )),
    db.delete(schema.checkIns).where(and(
      eq(schema.checkIns.memberId, memberId),
      eq(schema.checkIns.orgId, access.orgId),
    )),
    db.delete(schema.payments).where(and(
      eq(schema.payments.memberId, memberId),
      eq(schema.payments.orgId, access.orgId),
    )),
    // Pay links and reminder logs point at the member and their fee periods.
    db.delete(schema.payLinkEvents).where(and(
      eq(schema.payLinkEvents.orgId, access.orgId),
      inArray(schema.payLinkEvents.linkId, db.select({ id: schema.paymentLinks.id }).from(schema.paymentLinks)
        .where(and(eq(schema.paymentLinks.memberId, memberId), eq(schema.paymentLinks.orgId, access.orgId)))),
    )),
    db.delete(schema.paymentLinks).where(and(
      eq(schema.paymentLinks.memberId, memberId),
      eq(schema.paymentLinks.orgId, access.orgId),
    )),
    db.delete(schema.reminderLogs).where(and(
      eq(schema.reminderLogs.memberId, memberId),
      eq(schema.reminderLogs.orgId, access.orgId),
    )),
    db.delete(schema.subscriptionInstalments).where(and(
      eq(schema.subscriptionInstalments.orgId, access.orgId),
      inArray(schema.subscriptionInstalments.subscriptionId, db.select({ id: schema.memberSubscriptions.id }).from(schema.memberSubscriptions)
        .where(and(eq(schema.memberSubscriptions.memberId, memberId), eq(schema.memberSubscriptions.orgId, access.orgId)))),
    )),
    db.delete(schema.memberSubscriptions).where(and(
      eq(schema.memberSubscriptions.memberId, memberId),
      eq(schema.memberSubscriptions.orgId, access.orgId),
    )),
    db.delete(schema.members).where(and(
      eq(schema.members.id, memberId),
      eq(schema.members.orgId, access.orgId),
    )),
  ]);

  // Remove the member's photo from blob storage after the row is gone
  if (member.photoKey) {
    await deleteMemberPhoto(member.photoKey);
  }

  return { success: true };
});
