/** "Ask us": save a question for the inbox AI. Body: { text }. */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const body = await readBody<{ text?: unknown }>(event).catch(() => ({} as { text?: unknown }));
  return await askQuestion(event, access, body?.text);
});
