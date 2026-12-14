/** The quick-add screen: plans, members still missing a phone or due date, and how many are ready. */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  setHeader(event, "Cache-Control", "no-store");
  return await getQuickAddState(access.orgId);
});
