/**
 * Save every 5xx a real request hits (server/utils/app-errors.ts), so the
 * daily health watch sees breakage before an owner complains. 4xx are normal
 * (wrong password, validation) and are not saved.
 */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("error", (error, { event }) => {
    const err = error as { statusCode?: number; message?: string; stack?: string; cause?: unknown };
    const status = Number(err.statusCode ?? 500);
    if (status < 500) return;
    const path = event ? getRequestURL(event).pathname : "(no request)";
    const orgMatch = path.match(/^\/api\/orgs\/(\d+)/);
    recordAppErrorLater(event, {
      source: "server",
      status,
      method: event?.method ?? null,
      path,
      message: err.message || "Server error",
      detail: err.stack ? err.stack.split("\n").slice(0, 6).join("\n") : null,
      orgId: orgMatch ? Number(orgMatch[1]) : null,
      device: event ? deviceFromUserAgent(getHeader(event, "user-agent") || "") : null,
    });
  });
});
