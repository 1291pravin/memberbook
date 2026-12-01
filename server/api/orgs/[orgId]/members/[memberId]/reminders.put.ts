import { and, eq } from "drizzle-orm";

/**
 * Stop or restart automatic fee reminders for one member.
 * Body: { stopped: boolean }. The owner can still send one by hand from Collections.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const memberId = Number(getRouterParam(event, "memberId"));
  if (!Number.isInteger(memberId) || memberId <= 0) {
    throw createError({ statusCode: 400, statusMessage: "Invalid member ID" });
  }
  const body = await readBody(event) ?? {};
  if (typeof body.stopped !== "boolean") {
    throw createError({ statusCode: 400, statusMessage: "stopped must be true or false" });
  }

  const rows = await db
    .update(schema.members)
    .set({ remindersStoppedAt: body.stopped ? new Date().toISOString() : null })
    .where(and(eq(schema.members.id, memberId), eq(schema.members.orgId, access.orgId)))
    .returning({ id: schema.members.id });
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: "Member not found" });
  return { stopped: body.stopped };
});
