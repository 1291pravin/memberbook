/**
 * Delete the journey robot's throwaway accounts (server/utils/robot.ts).
 * Body: { dryRun?: boolean, olderThanMinutes?: number }. Admin token only.
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const body = await readBody<{ dryRun?: boolean; olderThanMinutes?: number } | null>(event).catch(() => null);
  const olderThanMinutes = Math.max(0, Math.min(10080, Number(body?.olderThanMinutes ?? 0) || 0));
  try {
    return { ok: true, ...(await cleanupRobotAccounts({ dryRun: Boolean(body?.dryRun), olderThanMinutes })) };
  }
  catch (err) {
    throw createError({ statusCode: 409, statusMessage: err instanceof Error ? err.message : String(err) });
  }
});
