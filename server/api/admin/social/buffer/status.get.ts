export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  return await bufferStatus();
});
