/**
 * Send the sample reminder to the owner's own WhatsApp (at most 3 a day).
 * Body: { memberId?, phone? } (phone only when they didn't give one at sign-up).
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const body = await readBody<{ memberId?: unknown; phone?: unknown }>(event).catch(() => ({} as { memberId?: unknown; phone?: unknown }));
  return await sendSampleReminder(access.orgId, Number(body?.memberId) || null, body?.phone);
});
