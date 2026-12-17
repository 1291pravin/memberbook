/**
 * Send the sample reminder to the owner's own WhatsApp (at most 3 a day).
 * Body: { memberId?, phone?, sample? } (phone only when they didn't give one at sign-up;
 * sample: true for the made-up member shown before anyone is added).
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const body = await readBody<{ memberId?: unknown; phone?: unknown; sample?: unknown }>(event).catch(() => ({} as { memberId?: unknown; phone?: unknown; sample?: unknown }));
  return await sendSampleReminder(access.orgId, Number(body?.memberId) || null, body?.phone, body?.sample === true);
});
