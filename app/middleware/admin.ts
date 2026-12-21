/**
 * Admin pages: check the admin sign-in once, then trust it for a few minutes.
 *
 * Asking the server on every page change made each tap in the admin wait for a
 * round trip before anything moved. Every /api/admin route still checks the
 * sign-in itself (requireAdminAccess), so this only decides whether to show the
 * sign-in page. A full reload, or logging out, checks again.
 */
const RECHECK_MS = 5 * 60_000;

export default defineNuxtRouteMiddleware(async (to) => {
  const checkedAt = useState<number>("admin-session-ok-at", () => 0);
  if (import.meta.client && checkedAt.value && Date.now() - checkedAt.value < RECHECK_MS) return;

  const requestFetch = useRequestFetch();
  const session = await requestFetch<{ authenticated: boolean }>("/api/admin/session").catch(() => null);

  if (!session?.authenticated) {
    checkedAt.value = 0;
    return navigateTo(`/admin?redirect=${encodeURIComponent(to.fullPath)}`);
  }
  checkedAt.value = Date.now();
});
