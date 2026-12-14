/** A Buffer post's state: ?id=<post id>. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const id = String(getQuery(event).id || "");
  if (!id) throw createError({ statusCode: 400, statusMessage: "id required" });
  return await bufferPost(id);
});
