/**
 * Offer setup help on WhatsApp to an owner who asked for it at sign-up
 * (server/utils/setup-help.ts). Body: { detail?: string, name?: string }. detail is
 * the middle line about where their setup stands (default: what they wanted first
 * and how many members are ready); name overrides the greeting ("there" if unknown).
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const orgId = Number(getRouterParam(event, "orgId"));
  if (!Number.isInteger(orgId) || orgId < 1) throw createError({ statusCode: 400, statusMessage: "Invalid organization" });
  const body = await readBody<{ detail?: string; name?: string }>(event).catch(() => ({} as { detail?: string; name?: string }));

  let detail = (body?.detail || "").trim();
  if (!detail) {
    const snap = await accountSnapshot(orgId);
    if (snap) detail = setupHelpDetail({ goal: snap.wantsFirst === "didn't say" ? null : snap.wantsFirst, type: snap.type, total: snap.members.total, ready: snap.members.ready });
  }
  let result;
  try {
    result = await sendSetupHelpWhatsApp(orgId, { detail, name: body?.name });
  }
  catch (err) {
    if (err instanceof SetupHelpError) throw createError({ statusCode: err.statusCode, statusMessage: err.message });
    throw err;
  }
  await recordAdminAuditLog(event, "setup_help_whatsapp", { targetOrgId: orgId, metadata: { ok: result.ok, error: result.error?.slice(0, 300) } });
  if (!result.ok) throw createError({ statusCode: 502, statusMessage: `WhatsApp did not accept the message: ${result.error}` });
  return { ok: true, phone: result.phone, text: result.text };
});
