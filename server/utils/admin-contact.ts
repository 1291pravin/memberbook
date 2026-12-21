import { sql } from "drizzle-orm";

/**
 * When we last wrote to each business owner and when they last wrote back, across
 * email (the owner's address in email_threads, system mails included) and WhatsApp
 * (the business's owner_whatsapp, matched on its last 10 digits). Used to close
 * "Needs you" items where we already reached out and got no answer.
 */
export interface OrgContact {
  lastOut: string | null;
  lastIn: string | null;
  lastOutVia: "email" | "WhatsApp" | null;
}

/** Days with no answer after our last message before an item counts as closed. */
export const NO_ANSWER_DAYS = 7;

export async function getOrgContacts(): Promise<Map<number, OrgContact>> {
  const rows = await db.all(sql`
    WITH owners AS (
      SELECT o.id AS org_id,
        lower((SELECT u.email FROM org_memberships m JOIN users u ON u.id = m.user_id
               WHERE m.org_id = o.id AND m.role = 'owner' ORDER BY m.id LIMIT 1)) AS email,
        CASE WHEN length(replace(replace(COALESCE(o.owner_whatsapp, ''), '+', ''), ' ', '')) >= 10
          THEN substr(replace(replace(o.owner_whatsapp, '+', ''), ' ', ''), -10) END AS phone10
      FROM organizations o
    )
    SELECT ow.org_id,
      (SELECT MAX(em.created_at) FROM email_messages em JOIN email_threads t ON t.id = em.thread_id
        WHERE t.address = ow.email AND em.direction = 'out' AND em.status = 'sent') AS email_out,
      (SELECT MAX(em.created_at) FROM email_messages em JOIN email_threads t ON t.id = em.thread_id
        WHERE t.address = ow.email AND em.direction = 'in') AS email_in,
      (SELECT MAX(w.created_at) FROM whatsapp_messages w
        WHERE ow.phone10 IS NOT NULL AND substr(w.phone, -10) = ow.phone10 AND w.direction = 'out'
          AND COALESCE(w.status, '') <> 'failed') AS wa_out,
      (SELECT MAX(w.created_at) FROM whatsapp_messages w
        WHERE ow.phone10 IS NOT NULL AND substr(w.phone, -10) = ow.phone10 AND w.direction = 'in') AS wa_in
    FROM owners ow
  `) as Array<{ org_id: number; email_out: string | null; email_in: string | null; wa_out: string | null; wa_in: string | null }>;

  const out = new Map<number, OrgContact>();
  for (const r of rows) {
    const emailOut = r.email_out ?? null;
    const waOut = r.wa_out ?? null;
    const lastOut = latest(emailOut, waOut);
    out.set(Number(r.org_id), {
      lastOut,
      lastIn: latest(r.email_in ?? null, r.wa_in ?? null),
      lastOutVia: !lastOut ? null : lastOut === waOut ? "WhatsApp" : "email",
    });
  }
  return out;
}

/**
 * We wrote to them on or after `sinceIso`, they haven't written back since, and
 * at least `days` days have passed. Returns null when that isn't so.
 */
export function wroteWithoutAnswer(c: OrgContact | undefined, sinceIso: string | null, days: number, now = Date.now()): OrgContact | null {
  if (!c?.lastOut) return null;
  if (sinceIso && c.lastOut < sinceIso) return null;
  if (c.lastIn && c.lastIn >= c.lastOut) return null;
  if (now - new Date(c.lastOut).getTime() < days * 86400000) return null;
  return c;
}

function latest(a: string | null, b: string | null) {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}
