import { sql } from "drizzle-orm";
import { OWNER_EMAIL_TEST_ORGS } from "./owner-emails";

/**
 * One check-in email per business when the owner stops using MemberBook
 * (Pravin, 21 Dec 2026: "Yes" to one short email per business after 8 days away).
 * Who: real businesses with members whose owner last used the app 8 to 21 days
 * ago ("slipping"), not our own test businesses or ones we hold, with a real email
 * address, never sent one before, not unsubscribed or asked us to stop, and no
 * message either way in the last 7 days. Sent from support@ like the other owner
 * emails, so a reply lands in /admin/inbox for the AI. Each send leaves a note on the
 * business timeline, which is also how we know it went out once.
 */

export const CHECKIN_NOTE_PREFIX = "Check-in email sent automatically";
const QUIET_CONTACT_DAYS = 7;

export interface CheckinCandidate {
  orgId: number;
  businessName: string;
  type: string;
  ownerName: string | null;
  email: string;
  daysAway: number;
}

export async function checkinCandidates(now = Date.now(), limit = 1): Promise<CheckinCandidate[]> {
  const [rows, contacts, blocked] = await Promise.all([
    getBusinessRows(),
    getOrgContacts(),
    db.all(sql`
      SELECT o.id AS org_id FROM organizations o
      WHERE EXISTS (SELECT 1 FROM admin_org_notes n WHERE n.org_id = o.id AND n.body LIKE ${`${CHECKIN_NOTE_PREFIX}%`})
      UNION
      SELECT m.org_id FROM org_memberships m JOIN users u ON u.id = m.user_id
      WHERE m.role = 'owner' AND (
        EXISTS (SELECT 1 FROM outreach_leads l WHERE lower(l.email) = lower(u.email) AND l.status = 'unsubscribed')
        OR EXISTS (SELECT 1 FROM email_messages em JOIN email_threads t ON t.id = em.thread_id
          WHERE t.address = lower(u.email) AND em.direction = 'in'
            AND (lower(em.body) LIKE '%unsubscribe%' OR lower(trim(em.body)) LIKE 'stop%'))
      )
    `) as Promise<Array<{ org_id: number }>>,
  ]);
  const skip = new Set(blocked.map(b => Number(b.org_id)));
  const recent = new Date(now - QUIET_CONTACT_DAYS * 86400000).toISOString();

  return rows
    .filter((b) => {
      if (b.health !== "slipping" || b.isTest || b.heldBySetup || b.stage === "lost") return false;
      if (isTeamEmail(b.ownerEmail) || !isDeliverableEmail(b.ownerEmail)) return false;
      if (skip.has(b.id) || OWNER_EMAIL_TEST_ORGS.includes(b.id)) return false;
      const c = contacts.get(b.id);
      if (c?.lastOut && c.lastOut >= recent) return false;
      if (c?.lastIn && c.lastIn >= recent) return false;
      return true;
    })
    .sort((a, b) => (a.daysSinceActive ?? 0) - (b.daysSinceActive ?? 0))
    .slice(0, limit)
    .map(b => ({
      orgId: b.id,
      businessName: b.name,
      type: b.type,
      ownerName: b.ownerName,
      email: String(b.ownerEmail).trim().toLowerCase(),
      daysAway: b.daysSinceActive ?? 8,
    }));
}

export function checkinEmailText(opts: { ownerName: string | null; businessName: string; type: string }) {
  const first = String(opts.ownerName || "").trim().split(/\s+/)[0] || "";
  const hi = /^[\p{L}][\p{L}.'-]{1,30}$/u.test(first) ? `Hi ${first.charAt(0).toUpperCase()}${first.slice(1).toLowerCase()},` : "Hello,";
  const people = opts.type === "tuition" ? "students" : "members";
  return [
    hi,
    `We noticed you haven't opened MemberBook for ${opts.businessName} for a while, so we wanted to check in.`,
    `If something got in the way, just reply to this email and tell us. We can add your ${people} and their fee dates for you, free, or fix anything that didn't work.`,
    "[Open MemberBook](https://memberbook.in/dashboard)",
    "If you'd rather not hear from us about this, reply \"stop\" and we won't write again.",
  ].join("\n\n");
}

export function checkinEmailSubject(businessName: string) {
  return `A quick check-in about ${businessName}`;
}

export async function sendCheckinEmail(c: CheckinCandidate) {
  const r = await sendNewEmail({
    to: c.email,
    name: c.ownerName,
    subject: checkinEmailSubject(c.businessName),
    text: checkinEmailText(c),
    by: "system",
  });
  if (r.ok) {
    await db.run(sql`INSERT INTO admin_org_notes (org_id, body, created_at)
      VALUES (${c.orgId}, ${`${CHECKIN_NOTE_PREFIX} to ${c.email}: no visit for ${c.daysAway} days. Their reply goes to the inbox.`}, ${new Date().toISOString()})`);
  }
  return r;
}

export function isDeliverableEmail(email: string | null | undefined): email is string {
  return !!email && /@/.test(email) && !/\.invalid$/i.test(email);
}
