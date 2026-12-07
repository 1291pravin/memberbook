/** Recent @memberbook.in posts with likes, comments, views and reach (admin). */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  return { media: await instagramMediaStats() };
});
