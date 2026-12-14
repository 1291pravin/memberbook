/** Connect Buffer for YouTube Shorts: { key } = Buffer API key (Settings → API). Stored encrypted; see server/utils/buffer.ts. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const { key } = await readBody<{ key?: string }>(event);
  if (!key || key.trim().length < 20) throw createError({ statusCode: 400, statusMessage: "key required" });
  return await saveBufferKey(key.trim());
});
