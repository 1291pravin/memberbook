/** Create a Reel container: { media: "<name in /social-media>", caption, thumbOffsetMs? }. Then poll publish.get. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const { media, caption, thumbOffsetMs } = await readBody<{ media?: string; caption?: string; thumbOffsetMs?: number }>(event);
  if (!media || !/^[\w.-]+\.mp4$/.test(media)) throw createError({ statusCode: 400, statusMessage: "media must be an uploaded .mp4 name" });
  const base = String(useRuntimeConfig().public?.appUrl || "https://memberbook.in");
  return await createReel(`${base.replace(/\/$/, "")}/social-media/${media}`, caption || "", thumbOffsetMs);
});
