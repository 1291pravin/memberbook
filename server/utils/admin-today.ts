import { sql } from "drizzle-orm";
import type { OrgContact } from "./admin-contact";

/**
 * What the admin should look at today: a to-do list built from every queue
 * (WhatsApp inbox, setup-help, help form, uploads, follow-ups, payment claims,
 * businesses going quiet, new signups nobody has spoken to) plus headline
 * numbers and a feed of the last two days. Used by /admin/today and the
 * daily digest email.
 */

export type TodoKind =
  | "whatsapp"
  | "setup_help"
  | "help_form"
  | "upload_failed"
  | "upload_stuck"
  | "follow_up"
  | "claims"
  | "slipping"
  | "new_signup"
  | "addon_review"
  | "addon_stuck"
  | "addon_bill";

export interface TodoItem {
  kind: TodoKind;
  /** Higher sorts first. */
  priority: number;
  title: string;
  detail: string;
  at: string | null;
  orgId: number | null;
  link: string;
  /** Extra ids the UI needs for inline actions. */
  ref?: { helpRequestId?: number; phone?: string };
}

export interface FeedItem {
  at: string;
  kind: "signup" | "upload" | "payments" | "help" | "note" | "whatsapp";
  text: string;
  orgId: number | null;
}

type Raw = Record<string, unknown>;

const UPLOAD_STUCK_HOURS = 2;

export async function getAdminToday() {
  const [businesses, contacts] = await Promise.all([getBusinessRows(), getOrgContacts()]);
  const real = businesses.filter(b => !b.isTest);
  // Customers only: Pravin's own test businesses (his Gmail and +aliases) never need him.
  const customers = real.filter(b => b.heldBySetup || !isTeamEmail(b.ownerEmail));
  /** Items we already acted on: we wrote and got no answer. Kept out of the list, shown on request. */
  const closed: TodoItem[] = [];
  const noAnswer = (c: OrgContact) => `We wrote by ${c.lastOutVia} on ${shortDay(c.lastOut!)} and got no answer.`;
  const byId = new Map(businesses.map(b => [b.id, b]));
  const today = todayIST();
  const since7 = dateIST(-6);
  const since48hIso = new Date(Date.now() - 48 * 3600000).toISOString();
  const stuckBeforeIso = new Date(Date.now() - UPLOAD_STUCK_HOURS * 3600000).toISOString();
  const failedSinceIso = new Date(Date.now() - 7 * 86400000).toISOString();

  const [unreadChats, helpForms, uploads, recentPayments, recentNotes, recentHelp, recentWhatsApp, week] = await Promise.all([
    db.all(sql`
      SELECT phone,
        (SELECT contact_name FROM whatsapp_messages c WHERE c.phone = m.phone AND c.contact_name IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS name,
        COUNT(*) AS unread, MIN(created_at) AS first_at,
        (SELECT body FROM whatsapp_messages l WHERE l.phone = m.phone AND l.direction = 'in' ORDER BY l.created_at DESC, l.id DESC LIMIT 1) AS last_body
      FROM whatsapp_messages m
      WHERE direction = 'in' AND read_at IS NULL
      GROUP BY phone ORDER BY first_at LIMIT 30
    `),
    db.all(sql`
      SELECT id, name, business_name, message, source_page, created_at FROM contact_submissions
      WHERE status = 'new' ORDER BY created_at LIMIT 30
    `),
    db.all(sql`
      SELECT u.id, u.org_id, u.status, u.message, u.created_at, u.processed_at, o.name AS org_name
      FROM data_uploads u JOIN organizations o ON o.id = u.org_id
      WHERE (u.status = 'failed' AND COALESCE(u.processed_at, u.created_at) >= ${failedSinceIso})
        OR (u.status IN ('pending', 'processing') AND u.created_at < ${stuckBeforeIso})
      ORDER BY u.id LIMIT 30
    `),
    db.all(sql`
      SELECT org_id, date(created_at, '+330 minutes') AS day, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount, MAX(created_at) AS last_at
      FROM payments WHERE created_at >= ${since48hIso}
      GROUP BY org_id, day ORDER BY last_at DESC LIMIT 40
    `),
    db.all(sql`SELECT org_id, body, created_at FROM admin_org_notes WHERE created_at >= ${since48hIso} ORDER BY created_at DESC LIMIT 20`),
    db.all(sql`SELECT business_name, source_page, created_at FROM contact_submissions WHERE created_at >= ${since48hIso} ORDER BY created_at DESC LIMIT 20`),
    db.all(sql`
      SELECT phone, COUNT(*) AS count, MAX(created_at) AS last_at,
        (SELECT contact_name FROM whatsapp_messages c WHERE c.phone = m.phone AND c.contact_name IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS name
      FROM whatsapp_messages m WHERE direction = 'in' AND created_at >= ${since48hIso}
      GROUP BY phone ORDER BY last_at DESC LIMIT 20
    `),
    db.all(sql`
      SELECT
        (SELECT COUNT(*) FROM payments p JOIN organizations o ON o.id = p.org_id
          WHERE p.date >= ${since7} AND lower(o.name) NOT LIKE '%test%' AND lower(o.name) NOT LIKE '%demo%' AND lower(o.name) NOT LIKE '%sample%') AS payments_7,
        (SELECT COALESCE(SUM(p.amount), 0) FROM payments p JOIN organizations o ON o.id = p.org_id
          WHERE p.date >= ${since7} AND lower(o.name) NOT LIKE '%test%' AND lower(o.name) NOT LIKE '%demo%' AND lower(o.name) NOT LIKE '%sample%') AS collected_7,
        (SELECT COUNT(*) FROM reminder_logs WHERE created_at >= ${new Date(Date.now() - 7 * 86400000).toISOString()}) AS reminders_7
    `),
  ]) as Raw[][];

  const todos: TodoItem[] = [];

  for (const c of unreadChats!) {
    const who = c.name ? `${c.name} (+${c.phone})` : `+${c.phone}`;
    todos.push({
      kind: "whatsapp",
      priority: 100,
      title: `Reply on WhatsApp to ${who}`,
      detail: `${Number(c.unread)} unread: "${String(c.last_body ?? "").slice(0, 120)}"`,
      at: String(c.first_at),
      orgId: null,
      link: `/admin/inbox?phone=${c.phone}`,
      ref: { phone: String(c.phone) },
    });
  }

  for (const b of customers.filter(b => b.setupHelpAskedAt && !b.setupHelpHandledAt)) {
    // Past the automatic WhatsApp nudge window (48 h), we wrote after they asked, no reply.
    const askedOver48h = Date.now() - new Date(b.setupHelpAskedAt!).getTime() > 48 * 3600000;
    const waiting = askedOver48h ? wroteWithoutAnswer(contacts.get(b.id), b.setupHelpAskedAt, SETUP_HELP_NO_ANSWER_DAYS) : null;
    (waiting ? closed : todos).push({
      kind: "setup_help",
      priority: 90,
      title: `${b.name} wants help setting up`,
      detail: waiting
        ? noAnswer(waiting)
        : `${b.ownerName || "The owner"} ticked "contact me on WhatsApp"${b.ownerWhatsapp ? ` · ${b.ownerWhatsapp}` : ""}`,
      at: b.setupHelpAskedAt,
      orgId: b.id,
      link: `/admin/businesses/${b.id}`,
    });
  }

  for (const h of helpForms!) {
    todos.push({
      kind: "help_form",
      priority: 85,
      title: `Help request from ${h.business_name || h.name}`,
      detail: String(h.message ?? "").slice(0, 160),
      at: String(h.created_at),
      orgId: null,
      link: "/admin/usage#help-requests",
      ref: { helpRequestId: Number(h.id) },
    });
  }

  for (const u of uploads!) {
    const failed = u.status === "failed";
    todos.push({
      kind: failed ? "upload_failed" : "upload_stuck",
      priority: failed ? 80 : 75,
      title: failed ? `${u.org_name}'s upload failed` : `${u.org_name}'s upload is still waiting`,
      detail: failed
        ? String(u.message || "No reason recorded. Load it by hand from Set up.")
        : `Sent ${hoursAgo(String(u.created_at))} hours ago. Check the hourly loading routine.`,
      at: String(u.processed_at || u.created_at),
      orgId: Number(u.org_id),
      link: `/admin/businesses/${u.org_id}`,
    });
  }

  for (const b of businesses.filter(b => b.followUpOn && b.followUpOn <= today)) {
    todos.push({
      kind: "follow_up",
      priority: b.followUpOn! < today ? 72 : 70,
      title: `Follow up with ${b.name}`,
      detail: `${b.followUpReason || "Planned follow-up"} · ${b.followUpOn! < today ? `overdue since ${shortDate(b.followUpOn!)}` : "due today"}`,
      at: `${b.followUpOn}T09:00:00+05:30`,
      orgId: b.id,
      link: `/admin/businesses/${b.id}`,
    });
  }

  for (const b of customers.filter(b => b.claimsWaiting > 0)) {
    todos.push({
      kind: "claims",
      priority: 60,
      title: `${b.name}: ${b.claimsWaiting} ${b.claimsWaiting === 1 ? "member says" : "members say"} they paid`,
      detail: "They tapped \"I have paid\" on the pay link. The owner checks their UPI app, then taps Confirm paid (or Not received) at the top of Fees due.",
      at: null,
      orgId: b.id,
      link: `/admin/businesses/${b.id}`,
    });
  }

  for (const b of customers.filter(b => b.health === "slipping" && b.stage !== "lost")) {
    // We wrote around or after their last visit and they never answered: nothing more to do by hand.
    const since = b.lastActiveAt ? new Date(new Date(b.lastActiveAt).getTime() - 2 * 86400000).toISOString() : null;
    const waiting = wroteWithoutAnswer(contacts.get(b.id), since, NO_ANSWER_DAYS);
    (waiting ? closed : todos).push({
      kind: "slipping",
      priority: 50,
      title: `${b.name} has gone quiet`,
      detail: waiting
        ? `${b.realMembers} members, last active ${b.daysSinceActive} days ago. ${noAnswer(waiting)}`
        : `${b.realMembers} members, last active ${b.daysSinceActive} days ago. Check in with the owner before they drop off.`,
      at: b.lastActiveAt,
      orgId: b.id,
      link: `/admin/businesses/${b.id}`,
    });
  }

  // New signups (1 to 14 days old) with nothing loaded that nobody has spoken to yet.
  for (const b of customers.filter(b => b.health === "new" && !b.stage && !b.setupHelpAskedAt && !b.lastNoteAt)) {
    const ageHours = hoursAgo(b.createdAt);
    if (ageHours < 12) continue;
    // The automatic welcome email already offers to load their register; only a reply needs us.
    const welcomed = wroteWithoutAnswer(contacts.get(b.id), b.createdAt, 0);
    (welcomed ? closed : todos).push({
      kind: "new_signup",
      priority: 40,
      title: `Welcome ${b.name}`,
      detail: welcomed
        ? `Signed up ${Math.round(ageHours / 24) || 1} ${Math.round(ageHours / 24) === 1 ? "day" : "days"} ago, no members yet. Our welcome ${welcomed.lastOutVia === "email" ? "email" : "message"} on ${shortDay(welcomed.lastOut!)} offered to load their register; no answer yet.`
        : `Signed up ${Math.round(ageHours / 24) || 1} ${Math.round(ageHours / 24) === 1 ? "day" : "days"} ago with no members yet. Offer to load their register for them.`,
      at: b.createdAt,
      orgId: b.id,
      link: `/admin/businesses/${b.id}`,
    });
  }

  // Add-on services: website drafts to check, stuck jobs, bills to verify.
  const [addOnRequests, claimedBills] = await Promise.all([
    db.all(sql`
      SELECT r.id, r.org_id, r.type, r.status, r.created_at, r.delivered_at, o.name AS org_name
      FROM service_requests r JOIN organizations o ON o.id = r.org_id
      WHERE r.status = 'needs_review' OR (r.status IN ('new', 'working') AND r.created_at < ${stuckBeforeIso})
      ORDER BY r.id LIMIT 30
    `),
    db.all(sql`
      SELECT b.id, b.org_id, b.amount, b.upi_ref, b.claimed_at, o.name AS org_name
      FROM add_on_bills b JOIN organizations o ON o.id = b.org_id
      WHERE b.status = 'claimed' ORDER BY b.claimed_at LIMIT 30
    `),
  ]) as Raw[][];
  for (const r of addOnRequests!) {
    const review = r.status === "needs_review";
    todos.push({
      kind: review ? "addon_review" : "addon_stuck",
      priority: review ? 78 : 74,
      title: review ? `Check ${r.org_name}'s website draft` : `${r.org_name}'s ${String(r.type).replace("_", " ")} request is still waiting`,
      detail: review
        ? "Approve it so the owner can publish, or send it back with what to fix."
        : `Asked ${hoursAgo(String(r.created_at))} hours ago. Check the hourly add-on routine.`,
      at: String(r.delivered_at || r.created_at),
      orgId: Number(r.org_id),
      link: `/admin/services?request=${r.id}`,
    });
  }
  for (const b of claimedBills!) {
    todos.push({
      kind: "addon_bill",
      priority: 65,
      title: `${b.org_name} says they paid ${formatRupeesShort(Number(b.amount))}`,
      detail: b.upi_ref ? `Check UPI reference ${b.upi_ref} in your bank app, then mark it paid.` : `No UPI reference: look for ₹${Math.round(Number(b.amount) / 100)} with the note "MemberBook #${b.id}" in your bank app, then mark it paid.`,
      at: String(b.claimed_at),
      orgId: Number(b.org_id),
      link: "/admin/services#bills",
    });
  }

  todos.sort((a, b) => b.priority - a.priority || String(a.at ?? "").localeCompare(String(b.at ?? "")));
  closed.sort((a, b) => b.priority - a.priority || String(a.at ?? "").localeCompare(String(b.at ?? "")));

  // Feed of the last 48 hours.
  const feed: FeedItem[] = [];
  for (const b of businesses.filter(b => b.createdAt >= since48hIso)) {
    feed.push({ at: b.createdAt, kind: "signup", text: `${b.name} signed up (${b.type})`, orgId: b.id });
  }
  for (const b of businesses.filter(b => b.lastUploadAt && b.lastUploadAt >= since48hIso)) {
    feed.push({ at: b.lastUploadAt!, kind: "upload", text: `${b.name} sent their data (${b.lastUploadStatus})`, orgId: b.id });
  }
  for (const p of recentPayments!) {
    const org = byId.get(Number(p.org_id));
    if (!org || org.isTest) continue;
    feed.push({
      at: String(p.last_at),
      kind: "payments",
      text: `${org.name} recorded ${Number(p.count)} ${Number(p.count) === 1 ? "payment" : "payments"} (${formatRupeesShort(Number(p.amount))})`,
      orgId: org.id,
    });
  }
  for (const h of recentHelp!) {
    feed.push({ at: String(h.created_at), kind: "help", text: `Help request from ${h.business_name}`, orgId: null });
  }
  for (const w of recentWhatsApp!) {
    feed.push({ at: String(w.last_at), kind: "whatsapp", text: `${Number(w.count)} WhatsApp ${Number(w.count) === 1 ? "message" : "messages"} from ${w.name || `+${w.phone}`}`, orgId: null });
  }
  for (const n of recentNotes!) {
    const org = byId.get(Number(n.org_id));
    feed.push({ at: String(n.created_at), kind: "note", text: `Note on ${org?.name ?? "a business"}: ${String(n.body).slice(0, 100)}`, orgId: Number(n.org_id) });
  }
  feed.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const counts: Record<string, number> = {};
  for (const b of real) counts[b.health] = (counts[b.health] ?? 0) + 1;
  const w = week![0] ?? {};

  return {
    today,
    summary: {
      activeBusinesses: counts.active ?? 0,
      usedThisWeek: real.filter(b => b.activeDays7 > 0).length,
      slipping: counts.slipping ?? 0,
      churned: counts.churned ?? 0,
      settingUp: counts.setting_up ?? 0,
      newSignups7: real.filter(b => b.createdAt >= new Date(Date.now() - 7 * 86400000).toISOString()).length,
      payments7: Number(w.payments_7 ?? 0),
      collected7: Number(w.collected_7 ?? 0),
      reminders7: Number(w.reminders_7 ?? 0),
      realBusinesses: real.length,
    },
    counts,
    todos,
    closed,
    feed: feed.slice(0, 40),
  };
}

function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

function hoursAgo(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3600000));
}

function shortDate(day: string): string {
  return new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}
