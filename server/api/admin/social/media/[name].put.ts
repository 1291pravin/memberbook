import { blob } from "@nuxthub/blob";

/** Upload a finished reel (raw mp4 body, max 50 MB) so Instagram can fetch it from /social-media/<name>. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const name = getRouterParam(event, "name") || "";
  if (!/^[\w.-]+\.mp4$/.test(name)) throw createError({ statusCode: 400, statusMessage: "name must end in .mp4" });
  const body = await readRawBody(event, false);
  if (!body || body.length < 1000 || body.length > 50 * 1024 * 1024) throw createError({ statusCode: 400, statusMessage: "mp4 body required (max 50 MB)" });
  await blob.put(`social/${name}`, body, { contentType: "video/mp4" });
  return { url: `/social-media/${name}`, bytes: body.length };
});
