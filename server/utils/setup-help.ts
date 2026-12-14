import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { goalSentence, peopleWordFor } from "~~/shared/utils/onboarding-goal";

/**
 * Setup help on WhatsApp for owners who gave their number at sign-up
 * (organizations.setup_help_consent_at + owner_whatsapp), with the approved
 * owner_setup_help template. Their reply opens the chat and the inbox AI answers.
 * Sent by an admin (POST /api/admin/setup-help/<orgId>/whatsapp) or automatically
 * by the onboarding:nudge task to owners who signed up and stopped before
 * their members had phones and due dates.
 */

/** How long after sign-up the automatic message waits, and until when it may still go. */
export const NUDGE_AFTER_MS = 2 * 3600000;
export const NUDGE_UNTIL_MS = 48 * 3600000;
/** Members with a phone and due date that count as "set up". */
export const NUDGE_READY_MEMBERS = 5;

export class SetupHelpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

/** The middle line of the message: what they wanted and where their setup stands. */
export function setupHelpDetail(opts: { goal: string | null; type: string; total: number; ready: number }) {
  const people = peopleWordFor(opts.type);
  const wanted = goalSentence(opts.goal);
  let where: string;
  if (opts.total === 0) where = `Your ${people} aren't added yet.`;
  else if (opts.ready === 0) where = `Your ${opts.total} ${people} are in, but none have a phone number and due date yet, so reminders can't go out.`;
  else where = `${opts.ready} of your ${opts.total} ${people} ${opts.ready === 1 ? "has" : "have"} a phone and due date so far.`;
  return [wanted, where].filter(Boolean).join(" ");
}

export async function sendSetupHelpWhatsApp(orgId: number, opts: { detail?: string; name?: string } = {}) {
  if (!canSendWhatsAppCloud()) throw new SetupHelpError(503, "WhatsApp sending is not configured yet");
  const [org] = await db.select({
    name: schema.organizations.name,
    ownerWhatsapp: schema.organizations.ownerWhatsapp,
    consentAt: schema.organizations.setupHelpConsentAt,
    ownerName: schema.users.name,
  })
    .from(schema.organizations)
    .leftJoin(schema.orgMemberships, and(eq(schema.orgMemberships.orgId, schema.organizations.id), eq(schema.orgMemberships.role, "owner")))
    .leftJoin(schema.users, eq(schema.users.id, schema.orgMemberships.userId))
    .where(eq(schema.organizations.id, orgId)).limit(1);
  if (!org) throw new SetupHelpError(404, "Organization not found");
  if (!org.consentAt || !org.ownerWhatsapp) throw new SetupHelpError(409, "This owner did not ask for WhatsApp setup help");
  if ((await sharedTemplateStatus(OWNER_SETUP_HELP_TEMPLATE)) !== "APPROVED") {
    throw new SetupHelpError(409, "The owner_setup_help template isn't approved by Meta yet");
  }

  let phone = org.ownerWhatsapp.replace(/\D/g, "");
  if (phone.length === 10) phone = `91${phone}`;
  // Owners often type the business name as their own name; greet them neutrally then.
  const first = (org.ownerName || "").trim().split(/\s+/)[0] || "";
  const sameAsBusiness = (org.ownerName || "").trim().toLowerCase() === org.name.trim().toLowerCase();
  const name = (opts.name || "").trim() || (first && !sameAsBusiness ? first : "there");
  const detail = (opts.detail || "").trim() || "We would be happy to set everything up for you.";
  const text = OWNER_SETUP_HELP_BODY.replace("{{1}}", name).replace("{{2}}", org.name).replace("{{3}}", detail);

  const result = await sendSimpleTemplate(OWNER_SETUP_HELP_TEMPLATE, phone, [name, org.name, detail]);
  await db.insert(schema.whatsappMessages).values({
    waMessageId: result.messageId ?? null,
    direction: "out",
    phone,
    type: "template",
    body: text,
    status: result.ok ? "sent" : "failed",
    error: result.ok ? null : result.error ?? null,
    sentBy: "system", // not "admin": the inbox AI should answer their reply
  });
  // Link the chat to the business so the inbox AI sees their setup.
  await db.insert(schema.whatsappConversations).values({ phone, orgId, updatedAt: new Date().toISOString() })
    .onConflictDoUpdate({ target: schema.whatsappConversations.phone, set: { orgId, updatedAt: new Date().toISOString() } });
  if (result.ok) {
    await db.update(schema.organizations).set({ setupHelpHandledAt: new Date().toISOString() }).where(eq(schema.organizations.id, orgId));
  }
  return { ok: result.ok, error: result.error, phone, text };
}

/**
 * Businesses due the automatic setup-help message: asked for help at sign-up,
 * 2 to 48 hours old, not contacted yet, fewer than 5 members with a phone and due
 * date, and the owner hasn't written to us on WhatsApp already.
 */
export async function setupHelpNudgeCandidates(now = Date.now(), limit = 2) {
  const from = new Date(now - NUDGE_UNTIL_MS).toISOString();
  const to = new Date(now - NUDGE_AFTER_MS).toISOString();
  const excluded = OWNER_EMAIL_TEST_ORGS.length ? sql`AND o.id NOT IN (${sql.join(OWNER_EMAIL_TEST_ORGS.map(id => sql`${id}`), sql`, `)})` : sql``;
  const rows = await db.all<{ id: number; type: string; goal: string | null; demo: string | null; owner_whatsapp: string }>(sql`
    SELECT o.id, o.type, o.onboarding_goal AS goal, o.demo_data_ids AS demo, o.owner_whatsapp
    FROM organizations o
    WHERE o.setup_help_consent_at IS NOT NULL AND o.setup_help_handled_at IS NULL
      AND COALESCE(o.owner_whatsapp, '') != ''
      AND o.created_at BETWEEN ${from} AND ${to}
      ${excluded}
    ORDER BY o.created_at
    LIMIT 10`);
  const out: { orgId: number; detail: string }[] = [];
  for (const r of rows) {
    const tail = r.owner_whatsapp.replace(/\D/g, "").slice(-10);
    const [wrote] = await db.all<{ n: number }>(sql`
      SELECT COUNT(*) AS n FROM whatsapp_messages WHERE direction = 'in' AND substr(phone, -10) = ${tail}`);
    if (Number(wrote?.n ?? 0) > 0) continue;
    const counts = await readyCounts(r.id, r.demo);
    if (counts.ready >= NUDGE_READY_MEMBERS) continue;
    out.push({ orgId: r.id, detail: setupHelpDetail({ goal: r.goal, type: r.type, total: counts.total, ready: counts.ready }) });
    if (out.length >= limit) break;
  }
  return out;
}
