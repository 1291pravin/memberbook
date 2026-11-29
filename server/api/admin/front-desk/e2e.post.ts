import { and, desc, eq } from "drizzle-orm";

/** A number no one has (Indian mobiles never start with 0): WhatsApp refuses delivery, nothing reaches a person. */
const FRONT_DESK_TEST_PHONE = "910000000001";

/**
 * End-to-end test of the front desk without a real phone: saves an incoming
 * message exactly as the WhatsApp webhook does, routes it, lets the bot answer
 * (same code path, including the send attempt and the lead), and returns what
 * happened. Delivery to Meta fails by design for the test number; a real
 * delivery test is a person tapping the bot's wa.me link.
 *   {code, text}  first message (the "(ref CODE)" tag is added for you)
 *   {text}        a follow-up in the same chat
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const body = await readBody<{ code?: unknown; text?: unknown }>(event).catch(() => null);
  const text = String(body?.text ?? "").trim().slice(0, 1000);
  if (!text) throw createError({ statusCode: 400, statusMessage: "text is required" });
  const code = typeof body?.code === "string" ? body.code.toUpperCase() : "";
  const message = code ? `${text} (ref ${code})` : text;
  const phone = FRONT_DESK_TEST_PHONE;
  const started = Date.now();

  const [saved] = await db.insert(schema.whatsappMessages).values({ waMessageId: `e2e-${crypto.randomUUID()}`, direction: "in", phone, contactName: "Front desk test", type: "text", body: message, status: "received" }).returning();
  const bot = await routeToFrontDesk(phone, message, saved!.createdAt);
  if (!bot) return { routed: false, note: "No bot took this message (unknown code, bot off, or chat expired)." };
  const result = await answerFrontDesk(event, bot, phone, "Front desk test");
  const [reply] = await db.select().from(schema.whatsappMessages)
    .where(and(eq(schema.whatsappMessages.phone, phone), eq(schema.whatsappMessages.direction, "out")))
    .orderBy(desc(schema.whatsappMessages.id)).limit(1);
  const [lead] = await db.select().from(schema.frontDeskLeads)
    .where(and(eq(schema.frontDeskLeads.botId, bot.id), eq(schema.frontDeskLeads.phone, phone))).limit(1);
  return {
    routed: true,
    bot: { id: bot.id, code: bot.code, name: bot.businessName },
    reply: reply?.body ?? null,
    sentBy: reply?.sentBy ?? null,
    sendStatus: reply?.status ?? null,
    sendError: reply?.error ?? null,
    handoff: result.handoff ?? null,
    lead,
    ms: Date.now() - started,
  };
});
