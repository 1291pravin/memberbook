/** The WhatsApp reminder a member would get, as they'd see it. ?memberId= optional (soonest fee otherwise). */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  setHeader(event, "Cache-Control", "no-store");
  const memberId = Number(getQuery(event).memberId) || null;
  const preview = await reminderPreview(access.orgId, memberId);
  if (!preview) return { preview: null };
  const { vars: _vars, payToken: _token, ...rest } = preview;
  return { preview: rest, canSend: canSendWhatsAppCloud() };
});
