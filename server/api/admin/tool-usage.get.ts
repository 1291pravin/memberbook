import { sql } from "drizzle-orm";

/** Admin: how the gym membership form (guide, free tool, online form) is used. */
const PAGES = ["/guides/gym-membership-form-format", "/tools/gym-membership-form"];

export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const days = readPositiveInteger(getQuery(event).days, 28, 365);
  const sinceDay = dateIST(-(days - 1));
  const sinceIso = new Date(`${sinceDay}T00:00:00+05:30`).toISOString();

  const [pageRows, eventRows, allTimeRows, signupRows, orgRows] = await Promise.all([
    db.all<{ path: string; visitors: number; landings: number }>(sql`
      SELECT path, COUNT(DISTINCT visitor_id) AS visitors, SUM(CASE WHEN is_landing = 1 THEN 1 ELSE 0 END) AS landings
      FROM site_visits WHERE day >= ${sinceDay} AND path IN (${sql.join(PAGES.map(p => sql`${p}`), sql`, `)})
      GROUP BY path`),
    db.all<{ action: string; n: number; people: number }>(sql`
      SELECT action, COUNT(*) AS n, COUNT(DISTINCT COALESCE(visitor_id, 'org' || org_id)) AS people
      FROM tool_events WHERE tool = 'membership_form' AND day >= ${sinceDay} GROUP BY action`),
    db.all<{ action: string; n: number }>(sql`
      SELECT action, COUNT(*) AS n FROM tool_events WHERE tool = 'membership_form' GROUP BY action`),
    db.all<{ n: number }>(sql`
      SELECT COUNT(*) AS n FROM users
      WHERE created_at >= ${sinceIso} AND (${sql.join(PAGES.map(p => sql`signup_landing LIKE ${`${p}%`}`), sql` OR `)})`),
    db.all<{ org_id: number; name: string; filled: number; added: number }>(sql`
      SELECT o.id AS org_id, o.name,
        (SELECT COUNT(*) FROM join_requests j WHERE j.org_id = o.id) AS filled,
        (SELECT COUNT(*) FROM join_requests j WHERE j.org_id = o.id AND j.status = 'added') AS added
      FROM organizations o WHERE o.join_form_token IS NOT NULL
      ORDER BY filled DESC, o.id DESC LIMIT 20`),
  ]);

  const ev = (a: string) => eventRows.find((r: { action: string }) => r.action === a);
  const all = (a: string) => Number(allTimeRows.find((r: { action: string }) => r.action === a)?.n ?? 0);
  const page = (p: string) => pageRows.find((r: { path: string }) => r.path === p);
  return {
    days,
    pages: PAGES.map(p => ({ path: p, visitors: Number(page(p)?.visitors ?? 0), fromSearch: Number(page(p)?.landings ?? 0) })),
    period: {
      blankDownloads: Number(ev("blank_pdf")?.n ?? 0) + Number(ev("blank_word")?.n ?? 0),
      customDownloads: Number(ev("pdf")?.n ?? 0) + Number(ev("word")?.n ?? 0),
      downloaders: Number(ev("pdf")?.people ?? 0) + Number(ev("word")?.people ?? 0) + Number(ev("blank_pdf")?.people ?? 0) + Number(ev("blank_word")?.people ?? 0),
      prints: Number(ev("print")?.n ?? 0),
      useOnlineTaps: Number(ev("use_online")?.n ?? 0),
      signups: Number(signupRows[0]?.n ?? 0),
      formsMade: Number(ev("form_link_made")?.n ?? 0),
      formsFilled: Number(ev("form_filled")?.n ?? 0),
      membersAdded: Number(ev("form_member_added")?.n ?? 0),
    },
    allTime: {
      downloads: all("pdf") + all("word") + all("blank_pdf") + all("blank_word"),
      formsMade: all("form_link_made"),
      formsFilled: all("form_filled"),
      membersAdded: all("form_member_added"),
    },
    businesses: orgRows.map((r: { org_id: number; name: string; filled: number; added: number }) => ({ orgId: r.org_id, name: r.name, filled: Number(r.filled), added: Number(r.added) })),
  };
});
