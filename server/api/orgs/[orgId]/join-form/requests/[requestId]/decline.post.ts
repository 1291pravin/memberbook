import { and, eq } from "drizzle-orm";

/** Decline a filled joining form (spam, duplicate, didn't join). The photo is deleted. */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const id = Number(getRouterParam(event, "requestId"));
  if (!Number.isInteger(id) || id <= 0) throw createError({ statusCode: 400, statusMessage: "Invalid form" });
  const [req] = await db.select({ status: schema.joinRequests.status, photoKey: schema.joinRequests.photoKey }).from(schema.joinRequests)
    .where(and(eq(schema.joinRequests.id, id), eq(schema.joinRequests.orgId, access.orgId))).limit(1);
  if (!req) throw createError({ statusCode: 404, statusMessage: "Form not found" });
  if (req.status !== "pending") throw createError({ statusCode: 409, statusMessage: "This form was already handled" });
  if (req.photoKey) await deleteMemberPhoto(req.photoKey);
  await db.update(schema.joinRequests).set({ status: "declined", handledAt: new Date().toISOString(), photoKey: null })
    .where(and(eq(schema.joinRequests.id, id), eq(schema.joinRequests.orgId, access.orgId)));
  return { ok: true };
});
