import { sql } from "drizzle-orm";

/**
 * Admin Home "how are we doing" numbers, beside /api/admin/today's to-do list:
 * site visitors and where they came from, new signups and their source,
 * Google search clicks, plan revenue and trials, and the autopilot's health
 * (health watch, WhatsApp reminders, cold email). Each part fails on its own,
 * so one slow source never blanks the page.
 */
type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0) || 0;
const str = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));

async function safe<T>(fn: () => Promise<T>, ms = 6000): Promise<T | null> {
  try {
    return await Promise.race([
      fn(),
      new Promise<null>(resolve => setTimeout(() => resolve(null), ms)),
    ]);
  }
  catch (err) {
    console.error("[admin pulse]", err);
    return null;
  }
}

const PLAN_ADD_ONS = ["auto_reminders", "pro"];

export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);

  const today = todayIST();
  const since14 = dateIST(-13);
  const since7 = dateIST(-6);
  const since28Iso = new Date(`${dateIST(-27)}T00:00:00+05:30`).toISOString();
  const since7Iso = new Date(`${since7}T00:00:00+05:30`).toISOString();
  const prev7Iso = new Date(`${dateIST(-13)}T00:00:00+05:30`).toISOString();
  const monthStart = monthStartIST();
  const excluded = WATCH_EXCLUDED_ORGS;

  const [visitDays, sources7, signupRows, planRows, billRows, reminderRows, outreach, watch, gsc, number] = await Promise.all([
    safe(() => db.all(sql`
      SELECT day, COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(DISTINCT CASE WHEN country = 'IN' THEN visitor_id END) AS india,
        SUM(CASE WHEN is_landing = 1 THEN 1 ELSE 0 END) AS visits
      FROM site_visits WHERE ${sitePagesOnly} AND day >= ${since14} GROUP BY day ORDER BY day`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT COALESCE(source, 'Direct') AS source, COUNT(DISTINCT visitor_id) AS visitors
      FROM site_visits WHERE ${sitePagesOnly} AND day >= ${since7} AND is_landing = 1 AND country = 'IN'
      GROUP BY 1 ORDER BY visitors DESC LIMIT 6`) as Promise<Row[]>),
    // Owners of businesses created in the last 28 days, with first-touch attribution.
    safe(() => db.all(sql`
      SELECT o.id AS org_id, o.name, o.type, o.created_at, u.email,
        u.signup_source, u.signup_medium, u.signup_campaign, u.signup_landing, u.signup_city,
        (SELECT COUNT(*) FROM members m WHERE m.org_id = o.id) AS members
      FROM organizations o
      LEFT JOIN org_memberships om ON om.org_id = o.id AND om.role = 'owner'
      LEFT JOIN users u ON u.id = om.user_id
      WHERE o.created_at >= ${since28Iso}
      GROUP BY o.id
      ORDER BY o.created_at DESC`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT a.org_id, o.name, a.add_on, a.status, a.price, a.billing_cycle, a.trial_ends_on, a.paid_until, a.started_at
      FROM org_add_ons a JOIN organizations o ON o.id = a.org_id
      WHERE a.add_on IN ('auto_reminders', 'pro') AND a.status = 'active'`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT b.id, b.org_id, o.name, b.period, b.amount, b.status, b.claimed_at, b.paid_at
      FROM add_on_bills b JOIN organizations o ON o.id = b.org_id
      WHERE b.status IN ('due', 'claimed') OR (b.status = 'paid' AND b.paid_at >= ${monthStart})`) as Promise<Row[]>),
    safe(() => db.all(sql`
      SELECT
        SUM(CASE WHEN created_at >= ${since7Iso} AND channel = 'whatsapp_api' THEN 1 ELSE 0 END) AS sent7,
        SUM(CASE WHEN created_at >= ${since7Iso} AND channel = 'whatsapp_api' AND status = 'failed' THEN 1 ELSE 0 END) AS failed7,
        SUM(CASE WHEN created_at >= ${since7Iso} AND channel = 'whatsapp_api' AND status IN ('delivered', 'read') THEN 1 ELSE 0 END) AS delivered7,
        SUM(CASE WHEN created_at >= ${since7Iso} AND channel = 'whatsapp_link' THEN 1 ELSE 0 END) AS tapped7
      FROM reminder_logs WHERE created_at >= ${since7Iso}`) as Promise<Row[]>),
    safe(async () => {
      const cfg = outreachConfig();
      const [counts, sentToday] = await Promise.all([
        db.all(sql`SELECT status, COUNT(*) AS n FROM outreach_leads GROUP BY status`) as Promise<Row[]>,
        outreachSentToday(),
      ]);
      return {
        enabled: cfg.enabled,
        dailyCap: cfg.dailyCap,
        sentToday,
        counts: Object.fromEntries(counts.map(c => [String(c.status), num(c.n)])) as Record<string, number>,
      };
    }),
    safe(() => getHealthWatch({ days: 28 }), 8000),
    gscConfigured()
      ? safe(async () => {
          // Search Console lags 2-3 days: compare the latest 7 full days with the 7 before.
          const end = dateIST(-3);
          const rows = await querySearchConsole({ startDate: dateIST(-16), endDate: end, dimensions: ["date"] });
          const cut = dateIST(-9);
          let clicks = 0; let impressions = 0; let prevClicks = 0;
          for (const r of rows) {
            if (r.keys[0]! > cut) { clicks += r.clicks; impressions += r.impressions; }
            else prevClicks += r.clicks;
          }
          return { clicks, impressions, prevClicks, through: end };
        })
      : Promise.resolve(null),
    safe(() => getNumberQuality(), 5000),
  ]);

  // Site visitors: 14 days, so this week can be compared with last. The headline counts
  // visitors in India only: our customers are there, and most visits from abroad are
  // scripted single-page hits that swing the total by 2x from day to day.
  const byDay = new Map((visitDays ?? []).map(r => [String(r.day), { india: num(r.india), all: num(r.visitors) }]));
  const days: Array<{ day: string; visitors: number; all: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const d = dateIST(-i);
    const v = byDay.get(d);
    days.push({ day: d, visitors: v?.india ?? 0, all: v?.all ?? 0 });
  }
  const visitors7 = days.slice(7).reduce((s, d) => s + d.visitors, 0);
  const visitorsPrev7 = days.slice(0, 7).reduce((s, d) => s + d.visitors, 0);
  const visitorsAll7 = days.slice(7).reduce((s, d) => s + d.all, 0);

  // Real signups only: no team, robot or test businesses.
  const signups = (signupRows ?? [])
    .filter(r => !excluded.includes(num(r.org_id)) && !isTeamEmail(str(r.email)) && !/\b(test|demo|sample)\b|robot/i.test(String(r.name ?? "")))
    .map(r => ({
      orgId: num(r.org_id),
      name: String(r.name ?? ""),
      type: String(r.type ?? ""),
      createdAt: String(r.created_at),
      source: str(r.signup_source) ?? (str(r.signup_landing) ? "Direct" : "Unknown"),
      campaign: str(r.signup_campaign),
      landing: str(r.signup_landing),
      city: str(r.signup_city),
      members: num(r.members),
    }));
  const signups7 = signups.filter(s => s.createdAt >= since7Iso).length;
  const signupsPrev7 = signups.filter(s => s.createdAt >= prev7Iso && s.createdAt < since7Iso).length;
  const signupSources: Record<string, number> = {};
  for (const s of signups) signupSources[s.source] = (signupSources[s.source] ?? 0) + 1;

  // Plans: paying (paid through today or later) and trials (with their end date).
  const plans = (planRows ?? [])
    .filter(r => !excluded.includes(num(r.org_id)) && PLAN_ADD_ONS.includes(String(r.add_on)))
    .map((r) => {
      const paidUntil = str(r.paid_until);
      const trialEndsOn = str(r.trial_ends_on);
      // paid_until also covers the free trial (it is set to the trial's end), so a
      // business only counts as paying once paid_until runs past the trial.
      const paidPastTrial = Boolean(paidUntil && paidUntil >= today && (!trialEndsOn || paidUntil > trialEndsOn));
      const inTrial = Boolean(trialEndsOn && trialEndsOn >= today);
      const paying = paidPastTrial;
      const yearly = r.billing_cycle === "yearly";
      return {
        orgId: num(r.org_id),
        name: String(r.name ?? ""),
        plan: r.add_on === "pro" ? "Pro" : "Autopilot",
        state: paying ? "paying" as const : inTrial ? "trial" as const : "lapsed" as const,
        paidAhead: paying && inTrial,
        trialEndsOn,
        paidUntil,
        monthly: Math.round(num(r.price) / (yearly ? 12 : 1)),
      };
    });
  const paying = plans.filter(p => p.state === "paying");
  const trials = plans.filter(p => p.state === "trial").sort((a, b) => String(a.trialEndsOn).localeCompare(String(b.trialEndsOn)));
  const bills = (billRows ?? []).filter(b => !excluded.includes(num(b.org_id)));
  const r0 = reminderRows?.[0] ?? {};

  // Parts that failed or timed out, so the page can say so instead of showing zeros.
  const failed = Object.entries({ visitors: visitDays, sources: sources7, signups: signupRows, plans: planRows, bills: billRows, reminders: reminderRows, outreach, autopilot: watch })
    .filter(([, v]) => v === null)
    .map(([k]) => k);

  return {
    today,
    failed,
    growth: {
      visitors7,
      visitorsPrev7,
      visitorsAll7,
      days,
      sources: (sources7 ?? []).map(s => ({ source: String(s.source), visitors: num(s.visitors) })),
      signups7,
      signupsPrev7,
      signups28: signups.length,
      signupSources,
      signups: signups.slice(0, 8),
      google: gsc,
      googleConfigured: gscConfigured(),
    },
    money: {
      mrr: paying.reduce((s, p) => s + p.monthly, 0),
      paying: paying.length,
      trials,
      lapsed: plans.filter(p => p.state === "lapsed").length,
      billsToCheck: bills.filter(b => b.status === "claimed").map(b => ({ id: num(b.id), orgId: num(b.org_id), name: String(b.name), amount: num(b.amount), period: String(b.period) })),
      billsDue: bills.filter(b => b.status === "due").length,
      billsDueAmount: bills.filter(b => b.status === "due").reduce((s, b) => s + num(b.amount), 0),
      paidThisMonth: bills.filter(b => b.status === "paid").reduce((s, b) => s + num(b.amount), 0),
    },
    autopilot: {
      status: (watch?.status ?? null) as "red" | "amber" | "green" | null,
      issues: (watch?.issues ?? []).slice(0, 4).map(i => ({ id: i.id, severity: i.severity, title: i.title, count: i.count })),
      reminders: {
        sent7: num(r0.sent7),
        delivered7: num(r0.delivered7),
        failed7: num(r0.failed7),
        tapped7: num(r0.tapped7),
      },
      outreach,
      // MemberBook's WhatsApp number in Meta: GREEN/YELLOW/RED quality and daily limit tier.
      number,
    },
  };
});
