import type { H3Event } from "h3";

/**
 * Short, typeable links said and shown in daily Reels/Shorts
 * (memberbook.in/ig/library, memberbook.in/yt/gym). They redirect to the
 * matching landing page with UTM tags so visits show up per platform on
 * /admin/analytics. Unknown pages fall back to the home page.
 */
const PAGES: Record<string, string> = {
  gym: "/gym",
  library: "/library",
  coaching: "/tuition",
  tuition: "/tuition",
  home: "/",
};

const SOURCES = {
  ig: { source: "instagram", campaign: "reel" },
  yt: { source: "youtube", campaign: "short" },
} as const;

export function socialRedirect(event: H3Event, from: keyof typeof SOURCES, page: string | undefined) {
  const key = String(page || "").toLowerCase();
  const path = PAGES[key] ?? "/";
  const { source, campaign } = SOURCES[from];
  const q = new URLSearchParams({ utm_source: source, utm_medium: "social", utm_campaign: campaign });
  if (PAGES[key]) q.set("utm_content", key);
  setResponseHeader(event, "Cache-Control", "no-store");
  setResponseHeader(event, "X-Robots-Tag", "noindex");
  return sendRedirect(event, `${path}?${q}`, 302);
}
