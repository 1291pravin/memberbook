/** Publish a YouTube Short now via Buffer: { media (R2 name from PUT /api/admin/social/media/<name>), title, description, categoryId? }. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const b = await readBody<{ media?: string; title?: string; description?: string; categoryId?: string }>(event);
  if (!b.media || !/^[\w.-]+\.mp4$/.test(b.media)) throw createError({ statusCode: 400, statusMessage: "media (an uploaded .mp4 name) required" });
  if (!b.title) throw createError({ statusCode: 400, statusMessage: "title required" });
  const videoUrl = `${getRequestURL(event).origin}/social-media/${b.media}`;
  return await postYouTubeShort({ videoUrl, title: b.title, description: b.description || "", categoryId: b.categoryId });
});
