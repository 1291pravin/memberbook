/**
 * Load Google Analytics once the page is ready, not during start-up.
 *
 * nuxt-gtag runs with initMode "manual" (nuxt.config.ts): its plugin sets up the
 * gtag() queue straight away, so page views and trackCtaClick() events are
 * queued and nothing is lost, but the 181 KB gtag.js script is only added here,
 * after the page has loaded and the browser is idle, or at the first tap, key
 * press or scroll, whichever comes first. On a mid-range phone that script was
 * the largest single download and the main cause of blocked taps at start-up
 * (PageSpeed, 21 Dec 2026).
 */
export default defineNuxtPlugin(() => {
  const options = useRuntimeConfig().public.gtag as { id?: string; tags?: Array<string | { id: string }>; url?: string };
  const firstTag = options.tags?.[0];
  const id = options.id || (typeof firstTag === "string" ? firstTag : firstTag?.id);
  if (!id) return;
  const src = `${options.url || "https://www.googletagmanager.com/gtag/js"}?id=${encodeURIComponent(id)}`;
  const INTERACTIONS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
  let started = false;

  const start = () => {
    if (started) return;
    started = true;
    for (const name of INTERACTIONS) window.removeEventListener(name, start);
    if (document.querySelector("script[data-gtag]")) return;
    // Same tag the module would add; the gtag() queue is already set up by nuxt-gtag.
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.gtag = "";
    document.head.appendChild(script);
  };

  for (const name of INTERACTIONS) window.addEventListener(name, start, { once: true, passive: true });

  const whenIdle = () => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(start, { timeout: 4000 });
    else setTimeout(start, 2500);
  };
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
});
