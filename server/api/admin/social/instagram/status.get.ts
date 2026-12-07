/** Whether Instagram posting is connected (server/utils/instagram.ts). */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  return await instagramStatus();
});
