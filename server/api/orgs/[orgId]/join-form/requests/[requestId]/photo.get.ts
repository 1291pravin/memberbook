import { and, eq } from "drizzle-orm";
import { blob } from "@nuxthub/blob";

/** The photo someone added to their joining form (staff of that business only). */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const id = Number(getRouterParam(event, "requestId"));
  if (!Number.isInteger(id) || id <= 0) throw createError({ statusCode: 400, statusMessage: "Invalid form" });
  const [req] = await db.select({ photoKey: schema.joinRequests.photoKey }).from(schema.joinRequests)
    .where(and(eq(schema.joinRequests.id, id), eq(schema.joinRequests.orgId, access.orgId))).limit(1);
  if (!req?.photoKey || !req.photoKey.startsWith(joinPhotoKeyPrefix(access.orgId))) throw createError({ statusCode: 404, statusMessage: "No photo" });
  const file = (getQuery(event).size === "thumb" ? await blob.get(memberThumbKey(req.photoKey)) : null) ?? await blob.get(req.photoKey);
  if (!file) throw createError({ statusCode: 404, statusMessage: "No photo" });
  setHeader(event, "Content-Type", file.type || "image/webp");
  setHeader(event, "Cache-Control", "private, max-age=3600");
  return file;
});
