/**
 * memberbook.in/ig: short, typeable link said in Instagram Reel captions
 * (caption links aren't clickable). Sends gym owners to /gym with UTM tags
 * so the visit shows up as Instagram on /admin/analytics.
 */
export default defineEventHandler((event) => {
  setResponseHeader(event, "Cache-Control", "no-store");
  setResponseHeader(event, "X-Robots-Tag", "noindex");
  return sendRedirect(event, "/gym?utm_source=instagram&utm_medium=social&utm_campaign=reel", 302);
});
