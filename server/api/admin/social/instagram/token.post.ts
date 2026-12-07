/** Connect @memberbook.in for Reel posting: { token } from the Meta app dashboard. See server/utils/instagram.ts. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const { token } = await readBody<{ token?: string }>(event);
  if (!token || token.length < 20) throw createError({ statusCode: 400, statusMessage: "token required" });
  return await saveInstagramToken(token.trim());
});
