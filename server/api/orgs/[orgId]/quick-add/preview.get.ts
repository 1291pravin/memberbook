/**
 * The WhatsApp reminder a member would get, as they'd see it. ?memberId= optional (soonest fee otherwise).
 * ?sample=1: the same reminder for a made-up member, for owners who haven't added anyone yet.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  setHeader(event, "Cache-Control", "no-store");
  const query = getQuery(event);
  const memberId = Number(query.memberId) || null;
  const preview = query.sample === "1" ? await sampleReminderPreview(access.orgId) : await reminderPreview(access.orgId, memberId);
  if (!preview) return { preview: null };
  const { vars: _vars, payToken: _token, ...rest } = preview;
  return { preview: rest, canSend: canSendWhatsAppCloud() };
});
