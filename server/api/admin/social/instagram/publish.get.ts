/** ?container=<id>: publishes the Reel once Instagram has processed it; poll every ~20 s. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const container = String(getQuery(event).container || "");
  if (!/^\d+$/.test(container)) throw createError({ statusCode: 400, statusMessage: "container required" });
  return await publishReel(container);
});
