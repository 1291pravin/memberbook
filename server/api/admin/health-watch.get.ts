/**
 * Where real owners get stuck and what is breaking, ranked (server/utils/health-watch.ts).
 * Query: ?days=28 (signup window). Admin token only. Read by scripts/autopilot/run.mjs.
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const days = Number(getQuery(event).days ?? 28) || 28;
  return await getHealthWatch({ days });
});
