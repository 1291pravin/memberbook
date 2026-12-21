/**
 * First-party page-view tracking for every page (see server/api/t.post.ts): the
 * public site, the logged-in dashboard and admin, and the links we send owners
 * and members (invite, pay, receipt, review...). The server stores token links
 * as their page kind only (/pay/:token), never the token.
 *
 * The first page of each browser-tab visit is the "landing" page and carries the
 * referrer and the query string (UTM tags); later pages only carry their path,
 * so filters and search boxes that change the query don't send extra beacons.
 * Browsers marked internal (the team, see internal-traffic.client.ts) are skipped.
 */
const LANDED_KEY = "mb_landed";
const COUNT_KEY = "mb_views";
const MAX_PER_TAB = 400; // safety cap so a redirect loop can't flood the database

export default defineNuxtPlugin({
  name: "site-visits",
  dependsOn: ["internal-traffic"],
  setup(nuxtApp) {
  const router = useRouter();
  let lastPath = "";

  function send(fullPath: string) {
    const withQuery = fullPath.split("#")[0] ?? "/";
    const path = withQuery.split("?")[0] || "/";
    if (path === lastPath || isInternalBrowser()) return;
    lastPath = path;

    let landing = true;
    try {
      landing = !sessionStorage.getItem(LANDED_KEY);
      sessionStorage.setItem(LANDED_KEY, "1");
      const count = Number(sessionStorage.getItem(COUNT_KEY) || 0) + 1;
      sessionStorage.setItem(COUNT_KEY, String(count));
      if (count > MAX_PER_TAB) return;
    }
    catch { /* private mode: treat every page as a landing */ }

    const body = JSON.stringify({ u: landing ? withQuery : path, r: landing ? document.referrer : undefined, l: landing ? 1 : 0 });
    // fetch (not sendBeacon) so the visitor-id cookie in the response is always stored.
    fetch("/api/t", { method: "POST", body, keepalive: true, credentials: "same-origin", headers: { "Content-Type": "text/plain" } }).catch(() => {});
  }

  nuxtApp.hook("app:mounted", () => send(router.currentRoute.value.fullPath));
  router.afterEach((to, from) => {
    if (from.matched.length === 0) return; // initial navigation, handled on mount
    send(to.fullPath);
  });
  },
});
