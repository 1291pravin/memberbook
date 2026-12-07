/** Connect @memberbook.in for Reel posting: { token, userId? } from the Meta app dashboard (userId = Instagram account id, needed for EAA tokens). See server/utils/instagram.ts. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const { token, userId } = await readBody<{ token?: string; userId?: string }>(event);
  if (!token || token.length < 20) throw createError({ statusCode: 400, statusMessage: "token required" });
  return await saveInstagramToken(token.trim(), userId?.trim());
});
