/**
 * Reload the page once when the browser can't load a JS chunk, which happens
 * when a phone still runs the previous release after a deploy (app_errors,
 * 13 Dec 2026: "Importing a module script failed." for org 17 on "/").
 *
 * Nuxt's own handler (experimental.emitRouteChunkError "automatic") only
 * reloads when the failure happens during a page change. This also covers
 * lazy components and plain import() calls, which fail outside navigation.
 * A sessionStorage timestamp allows one automatic reload per tab every
 * 5 minutes, so a chunk that is really missing can never cause a reload loop.
 */
export default defineNuxtPlugin({
  name: "mb:chunk-reload",
  setup(nuxtApp) {
    const router = useRouter();
    let navigatingTo: string | null = null;
    router.beforeEach((to) => {
      navigatingTo = to.fullPath;
    });
    router.afterEach(() => {
      navigatingTo = null;
    });

    let reloading = false;
    function reloadOnce() {
      if (reloading) return;
      try {
        if (!canReloadForChunkError(sessionStorage.getItem(CHUNK_RELOAD_KEY), Date.now())) return;
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      }
      catch {
        // No sessionStorage (private mode quirks): without the guard, don't reload at all.
        return;
      }
      reloading = true;
      // Land on the page they were opening, not the one they were leaving.
      reloadNuxtApp({ path: navigatingTo ?? undefined, force: true });
    }

    nuxtApp.hook("app:chunkError", () => reloadOnce());
    // import() calls with no preload deps fail without going through Vite's preload helper.
    window.addEventListener("unhandledrejection", (ev) => {
      if (isChunkLoadError(ev.reason)) reloadOnce();
    });
    window.addEventListener("error", (ev) => {
      if (isChunkLoadError(ev.error ?? ev.message)) reloadOnce();
    });
  },
});
