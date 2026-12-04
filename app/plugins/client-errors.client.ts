/**
 * Send browser errors that real owners and members hit to /api/client-error,
 * where the daily health watch reads them. The team's own browsers (see
 * internal-traffic.client.ts) are skipped. At most 5 reports per page load.
 */
const IGNORE = /ResizeObserver loop|Script error\.?$|Load failed$|NetworkError|Failed to fetch|AbortError|cancelled/i;

export default defineNuxtPlugin((nuxtApp) => {
  let sent = 0;
  const seen = new Set<string>();

  function report(err: unknown) {
    try {
      if (isInternalBrowser() || sent >= 5) return;
      const e = err as { message?: string; stack?: string; statusCode?: number } | undefined;
      // Fetch errors with a status are logged by the server already (5xx) or are normal (4xx).
      if (e && typeof e.statusCode === "number") return;
      const message = String(e?.message ?? err ?? "").slice(0, 300);
      if (!message || IGNORE.test(message) || seen.has(message)) return;
      seen.add(message);
      sent++;
      const body = JSON.stringify({
        path: window.location.pathname,
        message,
        detail: e?.stack ? String(e.stack).split("\n").slice(0, 6).join("\n") : null,
      });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/client-error", new Blob([body], { type: "application/json" }));
      else void fetch("/api/client-error", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    }
    catch {
      // Reporting must never break the page.
    }
  }

  nuxtApp.hook("vue:error", err => report(err));
  nuxtApp.hook("app:error", err => report(err));
  window.addEventListener("error", ev => report(ev.error ?? ev.message));
  window.addEventListener("unhandledrejection", ev => report(ev.reason));
});
