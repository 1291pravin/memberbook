/** Hindi TTS for the daily reels: { text, speaker?, model?, pace? } → { audio: base64 WAV }. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const b = await readBody<TtsInput>(event);
  if (!b.text || b.text.length > 1500) throw createError({ statusCode: 400, statusMessage: "text required (max 1500 chars)" });
  return { audio: await sarvamTts(b) };
});
