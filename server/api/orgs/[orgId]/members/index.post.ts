import { eq, count } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const body = await readBody(event);
  const { member, subscription, paymentId } = await createMember(event, access.orgId, body || {});

  // Return total member count so frontend can detect first member
  const memberCount = await db.select({ count: count() }).from(schema.members).where(eq(schema.members.orgId, access.orgId));
  const totalMembers = memberCount[0]?.count ?? 0;

  return { member, totalMembers, subscription, paymentId };
});
