/**
 * Search Console rows for the SEO loop.
 * Query: days (default 28, max 480), dimensions (comma list of query,page,date,device,country; default "query,page"),
 * limit (default 1000), page (substring filter on the page URL).
 * ?sitemaps=1 instead returns the sitemaps Google has (last read, URLs found, errors).
 */
const DIMENSIONS = new Set(["query", "page", "date", "device", "country"]);

export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const q = getQuery(event);
  if (q.sitemaps) return { sitemaps: await listSitemaps() };
  const days = Math.min(Math.max(Number(q.days) || 28, 1), 480);
  const dimensions = String(q.dimensions || "query,page").split(",").map(d => d.trim()).filter(d => DIMENSIONS.has(d));
  if (!dimensions.length) throw createError({ statusCode: 400, statusMessage: "dimensions must be query, page, date, device or country" });
  // Search Console data lags about 2 days.
  const endDate = addDaysToDate(todayIST(), -2);
  const startDate = addDaysToDate(endDate, -(days - 1));
  const rows = await querySearchConsole({
    startDate, endDate, dimensions,
    rowLimit: Number(q.limit) || 1000,
    page: q.page ? String(q.page).slice(0, 200) : undefined,
  });
  return { startDate, endDate, dimensions, rows };
});
