import { eq } from "drizzle-orm";
import { frontDeskEmail } from "~~/shared/utils/front-desk-email";

/**
 * The "we built your WhatsApp assistant" email for a verified bot's outreach lead.
 *   {}                 -> preview only: { to, subject, html, text }
 *   { test: "a@b.c" }  -> sends a [TEST] copy there (default support@), lead untouched
 *   { send: true }     -> sends to the lead from support@ via Resend. Only for a verified/live bot whose
 *                         lead is held for this test (status front_desk_hold); the lead becomes
 *                         front_desk_sent so the normal cold-email queue never mails it again.
 * Add followUp: true for the one follow-up (shorter, one sample). Its send only goes to a lead that
 * is front_desk_sent, first emailed 5+ days ago and not followed up yet; it sets followed_up_at.
 */
const FOLLOW_UP_AFTER_DAYS = 5;

export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const id = Number(getRouterParam(event, "id"));
  const body = await readBody<{ test?: unknown; send?: unknown; followUp?: unknown }>(event).catch(() => ({} as { test?: unknown; send?: unknown; followUp?: unknown }));
  const followUp = body?.followUp === true;
  const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.id, id)).limit(1);
  if (!bot) throw createError({ statusCode: 404, statusMessage: "Bot not found" });
  if (bot.status !== "verified" && bot.status !== "live") throw createError({ statusCode: 400, statusMessage: "Bot has not passed the verifier" });
  if (!bot.outreachLeadId) throw createError({ statusCode: 400, statusMessage: "Bot has no outreach lead" });
  const [lead] = await db.select().from(schema.outreachLeads).where(eq(schema.outreachLeads.id, bot.outreachLeadId)).limit(1);
  if (!lead) throw createError({ statusCode: 404, statusMessage: "Lead not found" });

  const cfg = outreachConfig();
  const samples = bot.samples ? (JSON.parse(bot.samples) as { q: string; a: string }[]) : [];
  if (samples.length < 2) throw createError({ statusCode: 400, statusMessage: "Bot needs at least 2 verified sample answers" });
  const mail = frontDeskEmail({
    appUrl: cfg.appUrl,
    lead: { id: lead.id, businessName: lead.businessName, contactName: lead.contactName, token: lead.token },
    bot: { code: bot.code, businessName: bot.businessName, businessType: bot.businessType, city: bot.city, waLink: frontDeskWaLink(bot) },
    samples,
    followUp,
  });

  if (body?.test === undefined && body?.send !== true) return { to: lead.email, leadStatus: lead.status, ...mail };
  if (!cfg.apiKey) throw createError({ statusCode: 400, statusMessage: "NUXT_RESEND_API_KEY is not set" });

  if (body?.send !== true) {
    const to = normaliseEmail(body.test === true ? OUTREACH_REPLY_TO : body.test);
    if (!to) throw createError({ statusCode: 400, statusMessage: "test must be an email" });
    const resendId = await sendViaResend(cfg.apiKey, { to, ...mail, subject: `[TEST] ${mail.subject}` });
    return { test: true, to, resendId };
  }

  if (followUp) {
    if (lead.status !== "front_desk_sent") throw createError({ statusCode: 409, statusMessage: `Lead status is ${lead.status}, not front_desk_sent` });
    if (lead.followedUpAt) throw createError({ statusCode: 409, statusMessage: "Already followed up" });
    if (!lead.sentAt || Date.now() - Date.parse(lead.sentAt) < FOLLOW_UP_AFTER_DAYS * 86400000) {
      throw createError({ statusCode: 409, statusMessage: `First email is less than ${FOLLOW_UP_AFTER_DAYS} days old` });
    }
    const resendId = await sendViaResend(cfg.apiKey, { to: lead.email, ...mail });
    const now = new Date().toISOString();
    await db.update(schema.outreachLeads)
      .set({ followedUpAt: now, lastError: null, notes: `${lead.notes || ""} [front desk follow-up ${now.slice(0, 10)}]`.trim(), updatedAt: now })
      .where(eq(schema.outreachLeads.id, lead.id));
    return { sent: true, followUp: true, to: lead.email, resendId };
  }

  if (lead.status !== "front_desk_hold") throw createError({ statusCode: 409, statusMessage: `Lead status is ${lead.status}, not front_desk_hold` });
  const resendId = await sendViaResend(cfg.apiKey, { to: lead.email, ...mail });
  const now = new Date().toISOString();
  await db.update(schema.outreachLeads)
    .set({ status: "front_desk_sent", sentAt: now, lastError: null, notes: `${lead.notes || ""} [front desk email ${now.slice(0, 10)}, bot ${bot.code}]`.trim(), updatedAt: now })
    .where(eq(schema.outreachLeads.id, lead.id));
  return { sent: true, to: lead.email, resendId };
});
