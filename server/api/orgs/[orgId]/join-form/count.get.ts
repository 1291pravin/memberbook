/** How many filled joining forms are waiting, for the badge on the Members page. */
export default defineEventHandler(async (event) => {
  return { pending: await pendingJoinCount(event.context.access.orgId) };
});
