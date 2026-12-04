/**
 * Browser errors from the app (app/plugins/client-errors.client.ts), for the
 * daily health watch. Public, so it is rate limited and stores only the page
 * path, the message and a few stack lines.
 */
export default defineEventHandler(async (event) => {
  await enforceRateLimit(`client-error:${getClientIp(event)}`, { limit: 30, windowSeconds: 3600 });
  const body = await readBody<{ path?: string; message?: string; detail?: string }>(event).catch(() => null);
  const message = String(body?.message ?? "").trim();
  if (!message) return { ok: true };
  const session = await getUserSession(event).catch(() => null);
  const orgId = (session as { currentOrg?: { orgId?: number } } | null)?.currentOrg?.orgId ?? null;
  recordAppErrorLater(event, {
    source: "client",
    path: String(body?.path ?? "/"),
    message,
    detail: body?.detail ? String(body.detail) : null,
    orgId,
    device: deviceFromUserAgent(getHeader(event, "user-agent") || ""),
  });
  return { ok: true };
});
