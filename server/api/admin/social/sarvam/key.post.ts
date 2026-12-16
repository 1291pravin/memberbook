/** Connect Sarvam AI TTS: { key }. Checked with a test request, stored encrypted (server/utils/sarvam.ts). */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const { key } = await readBody<{ key?: string }>(event);
  if (!key || key.trim().length < 10) throw createError({ statusCode: 400, statusMessage: "key required" });
  await saveSarvamKey(key.trim());
  return { ok: true };
});
