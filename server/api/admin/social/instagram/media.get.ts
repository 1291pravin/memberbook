/** Recent @memberbook.in posts with likes, comments, views and reach (admin). ?limit=1-25, default 25. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const limit = Math.min(Math.max(Number(getQuery(event).limit) || 25, 1), 25);
  return { media: await instagramMediaStats(limit) };
});
