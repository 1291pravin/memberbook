import { sql } from "drizzle-orm";

/**
 * Setup-help asks we have already answered close themselves: the owner asked more
 * than 48 hours ago (so the automatic WhatsApp nudge window is over), we wrote to
 * them after they asked (welcome email, nudge, AI or us), and they haven't written
 * back for SETUP_HELP_NO_ANSWER_DAYS. Marks them contacted (reversible with
 * "Mark as new" on /admin/usage) and leaves a note on the business timeline.
 * Run once a day from admin:digest, before the digest is built.
 */
export const SETUP_HELP_NO_ANSWER_DAYS = 2;

export async function autoCloseSetupHelp(now = Date.now()) {
  const askedBefore = new Date(now - 48 * 3600000).toISOString();
  const open = await db.all(sql`
    SELECT o.id, o.setup_help_consent_at AS asked_at,
      lower((SELECT u.email FROM org_memberships m JOIN users u ON u.id = m.user_id
             WHERE m.org_id = o.id AND m.role = 'owner' ORDER BY m.id LIMIT 1)) AS owner_email
    FROM organizations o
    WHERE o.setup_help_consent_at IS NOT NULL AND o.setup_help_handled_at IS NULL
      AND o.setup_help_consent_at < ${askedBefore}
  `) as Array<{ id: number; asked_at: string; owner_email: string | null }>;
  if (!open.length) return [];

  const contacts = await getOrgContacts();
  const closed: number[] = [];
  const at = new Date(now).toISOString();
  for (const o of open) {
    if (isTeamEmail(o.owner_email)) continue;
    const c = wroteWithoutAnswer(contacts.get(Number(o.id)), String(o.asked_at), SETUP_HELP_NO_ANSWER_DAYS, now);
    if (!c) continue;
    await db.run(sql`UPDATE organizations SET setup_help_handled_at = ${at} WHERE id = ${o.id} AND setup_help_handled_at IS NULL`);
    await db.run(sql`INSERT INTO admin_org_notes (org_id, body, created_at) VALUES (${o.id}, ${`Setup help closed automatically: we wrote by ${c.lastOutVia} on ${shortDayIST(c.lastOut!)} and got no answer. Mark as new on Setup help & usage to reopen.`}, ${at})`);
    closed.push(Number(o.id));
  }
  return closed;
}

function shortDayIST(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}
