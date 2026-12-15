import { and, eq, sql } from "drizzle-orm";

/**
 * The business's WhatsApp assistant: what it knows, its link, and how it's doing.
 * `active` = the business is on Pro (the assistant is a Pro feature).
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const [org, bot, active, planFacts] = await Promise.all([
    loadAssistantOrg(access.orgId),
    getOrgAssistant(access.orgId),
    isAddOnActive(access.orgId, "front_desk"),
    activePlanFacts(access.orgId),
  ]);
  if (!org) throw createError({ statusCode: 404, statusMessage: "Business not found" });
  const type = assistantType(org.type);
  let stats = { enquiries: 0, handoffs: 0, visits: 0 };
  if (bot) {
    const [row] = await db.select({
      enquiries: sql<number>`count(*)`,
      handoffs: sql<number>`sum(case when ${schema.frontDeskLeads.handoffReason} is not null then 1 else 0 end)`,
      visits: sql<number>`sum(case when ${schema.frontDeskLeads.wantsVisit} = 1 then 1 else 0 end)`,
    }).from(schema.frontDeskLeads).where(and(eq(schema.frontDeskLeads.botId, bot.id)));
    stats = { enquiries: Number(row?.enquiries ?? 0), handoffs: Number(row?.handoffs ?? 0), visits: Number(row?.visits ?? 0) };
  }
  return {
    active,
    type,
    business: { name: org.name, phone: org.phone, address: org.address, upi: !!org.upiId },
    plans: planFacts.map(f => ({ name: f.topic.replace(/^Fee: /, ""), text: f.text })),
    suggestions: suggestedTopics(type),
    assistant: bot
      ? {
          status: bot.status === "live" ? "live" : bot.status === "off" ? "off" : "draft",
          facts: ownerFactsOf(bot),
          link: frontDeskWaLink(bot),
          code: bot.code,
          updatedAt: bot.updatedAt,
        }
      : null,
    stats,
    triesLeft: Math.max(0, ASSISTANT_TRY_DAILY_CAP - (await assistantTriesToday(access.orgId))),
  };
});
