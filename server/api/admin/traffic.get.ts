import { sql } from "drizzle-orm";

/**
 * Admin Traffic page: who is on the site right now, today by hour, the latest
 * page views, where visitors are, Google search (when Search Console is set up),
 * the business funnel and cold email. The live part is cheap so the page can
 * poll it; ?live=1 returns only that part.
 */
type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0) || 0;
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

async function safe<T>(fn: () => Promise<T>, ms = 8000): Promise<T | null> {
  try {
    return await Promise.race([fn(), new Promise<null>(resolve => setTimeout(() => resolve(null), ms))]);
  }
  catch (err) {
    console.error("[admin traffic]", err);
    return null;
  }
}

async function livePart() {
  const midnightIso = new Date(`${todayIST()}T00:00:00+05:30`).toISOString();
  const since5 = new Date(Date.now() - 5 * 60000).toISOString();
  const since30 = new Date(Date.now() - 30 * 60000).toISOString();
  const [counts, hourly, feed] = await Promise.all([
    db.all(sql`
      SELECT
        (SELECT COUNT(DISTINCT visitor_id) FROM site_visits WHERE ${sitePagesOnly} AND created_at >= ${since5}) AS active5,
        (SELECT COUNT(DISTINCT visitor_id) FROM site_visits WHERE ${sitePagesOnly} AND created_at >= ${since30}) AS active30,
        (SELECT COUNT(DISTINCT visitor_id) FROM site_visits WHERE ${sitePagesOnly} AND created_at >= ${midnightIso}) AS today_visitors,
        (SELECT COUNT(DISTINCT CASE WHEN country = 'IN' THEN visitor_id END) FROM site_visits WHERE ${sitePagesOnly} AND created_at >= ${midnightIso}) AS today_india,
        (SELECT COUNT(*) FROM site_visits WHERE ${sitePagesOnly} AND created_at >= ${midnightIso}) AS today_views`) as Promise<Row[]>,
    db.all(sql`
      SELECT CAST(strftime('%H', created_at, '+330 minutes') AS integer) AS hour,
        COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(DISTINCT CASE WHEN country = 'IN' THEN visitor_id END) AS india
      FROM site_visits WHERE ${sitePagesOnly} AND created_at >= ${midnightIso} GROUP BY 1 ORDER BY 1`) as Promise<Row[]>,
    db.all(sql`
      SELECT created_at, path, is_landing, source, city, country, device
      FROM site_visits WHERE created_at >= ${midnightIso} ORDER BY created_at DESC LIMIT 15`) as Promise<Row[]>,
  ]);
  const c = counts[0] ?? {};
  const byHour = new Map(hourly.map(h => [num(h.hour), h]));
  const nowHour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" })) % 24;
  return {
    at: new Date().toISOString(),
    active5: num(c.active5),
    active30: num(c.active30),
    todayVisitors: num(c.today_visitors),
    todayIndia: num(c.today_india),
    todayViews: num(c.today_views),
    hourly: Array.from({ length: nowHour + 1 }, (_, h) => ({ hour: h, visitors: num(byHour.get(h)?.visitors), india: num(byHour.get(h)?.india) })),
    feed: feed.map(f => ({
      at: str(f.created_at),
      path: str(f.path),
      landing: num(f.is_landing) === 1,
      source: str(f.source) || null,
      city: str(f.city) || null,
      country: str(f.country) || null,
      device: str(f.device) || null,
    })),
  };
}

export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  if (getQuery(event).live) return { live: await livePart() };

  const since28 = dateIST(-27);
  const since35Iso = new Date(`${dateIST(-34)}T00:00:00+05:30`).toISOString();
  const excluded = WATCH_EXCLUDED_ORGS;
  const excludedSql = sql.join(excluded.map(id => sql`${id}`), sql`, `);

  const since7 = dateIST(-6);
  const [live, geo, cities, daily, totals, funnel, outreach, emailDaily, google, appPages] = await Promise.all([
    safe(livePart),
    safe(() => db.all(sql`
      SELECT CASE WHEN country = 'IN' THEN COALESCE(region, 'Unknown') ELSE 'Outside India' END AS place,
        COUNT(DISTINCT visitor_id) AS visitors
      FROM site_visits WHERE ${sitePagesOnly} AND day >= ${since28} GROUP BY 1 ORDER BY 2 DESC`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT city, region, COUNT(DISTINCT visitor_id) AS visitors
      FROM site_visits WHERE ${sitePagesOnly} AND country = 'IN' AND city IS NOT NULL AND day >= ${since28}
      GROUP BY city, region ORDER BY visitors DESC, city LIMIT 8`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT day, COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(DISTINCT CASE WHEN country = 'IN' THEN visitor_id END) AS india
      FROM site_visits WHERE ${sitePagesOnly} AND day >= ${since28} GROUP BY day ORDER BY day`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT (SELECT COUNT(DISTINCT visitor_id) FROM site_visits WHERE ${sitePagesOnly}) AS visitors,
        (SELECT MIN(day) FROM site_visits WHERE ${sitePagesOnly}) AS since`) as Promise<Row[]>),
    // Real businesses only: signed up, loaded 5+ members beyond the demo ones, tried a paid plan, paid a bill.
    safe(() => db.all(sql`
      WITH o AS (
        SELECT o.id, (SELECT COUNT(*) FROM members m WHERE m.org_id = o.id)
          - COALESCE(json_array_length(o.demo_data_ids, '$.memberIds'), 0) AS real_members
        FROM organizations o
        WHERE o.id NOT IN (${excludedSql})
          AND lower(o.name) NOT LIKE '%test%' AND lower(o.name) NOT LIKE '%demo%' AND lower(o.name) NOT LIKE '%robot%'
      ),
      t AS (SELECT DISTINCT org_id FROM org_add_ons WHERE add_on IN ('auto_reminders', 'pro') AND (trial_ends_on IS NOT NULL OR started_at IS NOT NULL)),
      p AS (SELECT DISTINCT org_id FROM add_on_bills WHERE status = 'paid')
      SELECT
        (SELECT COUNT(*) FROM o) AS signed_up,
        (SELECT COUNT(*) FROM o WHERE real_members >= 5) AS loaded,
        (SELECT COUNT(*) FROM o WHERE id IN t) AS tried,
        (SELECT COUNT(*) FROM o WHERE id IN p) AS paying`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT SUM(sent_at IS NOT NULL) AS sent, SUM(status = 'new') AS queued, SUM(status = 'replied') AS replied,
        SUM(status = 'unsubscribed') AS unsubscribed, SUM(status = 'failed') AS failed,
        SUM(clicked_at IS NOT NULL) AS clicked,
        (SELECT COUNT(*) FROM users WHERE signup_medium = 'cold-email') AS signups
      FROM outreach_leads`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT substr(sent_at, 1, 10) AS day, COUNT(*) AS sent FROM outreach_leads
      WHERE sent_at IS NOT NULL AND sent_at >= ${since35Iso} GROUP BY 1 ORDER BY 1`) as Promise<Row[]>),
    gscConfigured()
      ? safe(async () => {
          // Search Console lags about 2 days.
          const endDate = addDaysToDate(todayIST(), -2);
          const startDate = addDaysToDate(endDate, -27);
          const [byDay, pages, queries] = await Promise.all([
            querySearchConsole({ startDate, endDate, dimensions: ["date"] }),
            querySearchConsole({ startDate, endDate, dimensions: ["page"], rowLimit: 10 }),
            querySearchConsole({ startDate, endDate, dimensions: ["query"], rowLimit: 10 }),
          ]);
          const row = (r: GscRow) => ({ key: r.keys[0] ?? "", clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position });
          return { startDate, endDate, days: byDay.map(row), pages: pages.map(row), queries: queries.map(row) };
        }, 10000)
      : Promise.resolve(null),
    // Dashboard, admin and the links sent to owners and members (invite, pay, receipt...),
    // kept out of the visitor numbers above. Token links show as /pay/:token, invites as /invite/id-<id>.
    safe(() => db.all(sql`
      SELECT path, COUNT(*) AS views, COUNT(DISTINCT visitor_id) AS visitors, MAX(created_at) AS last_at
      FROM site_visits WHERE day >= ${since7} AND NOT ${sitePagesOnly}
      GROUP BY path ORDER BY last_at DESC LIMIT 25`) as Promise<Row[]>),
  ]);

  const f = funnel?.[0];
  const o = outreach?.[0];
  return {
    live,
    geo: (geo ?? []).map(g => ({ place: str(g.place), visitors: num(g.visitors) })),
    cities: (cities ?? []).map(c => ({ city: str(c.city), region: str(c.region), visitors: num(c.visitors) })),
    daily: (daily ?? []).map(d => ({ day: str(d.day), visitors: num(d.visitors), india: num(d.india) })),
    totals: totals?.[0] ? { visitors: num(totals[0].visitors), since: str(totals[0].since) } : null,
    funnel: f ? { signedUp: num(f.signed_up), loaded: num(f.loaded), tried: num(f.tried), paying: num(f.paying) } : null,
    outreach: o
      ? { sent: num(o.sent), queued: num(o.queued), replied: num(o.replied), unsubscribed: num(o.unsubscribed), failed: num(o.failed), clicked: num(o.clicked), signups: num(o.signups) }
      : null,
    emailDaily: (emailDaily ?? []).map(d => ({ day: str(d.day), sent: num(d.sent) })),
    google,
    googleConfigured: gscConfigured(),
    appPages: (appPages ?? []).map(a => ({ path: str(a.path), views: num(a.views), visitors: num(a.visitors), lastAt: str(a.last_at) })),
  };
});
