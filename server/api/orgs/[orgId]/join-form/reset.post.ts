/** Owner: make a new joining form link (the old link and QR stop working). */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  await ensureJoinForm(access.orgId, true);
  return { ok: true };
});
