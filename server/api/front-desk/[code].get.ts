import { eq } from "drizzle-orm";

/** Public info for a bot's demo page (/try/<code>). Only verified or live bots. */
export default defineEventHandler(async (event) => {
  const code = String(getRouterParam(event, "code") ?? "").toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw createError({ statusCode: 404, statusMessage: "Not found" });
  const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.code, code)).limit(1);
  if (!bot || (bot.status !== "verified" && bot.status !== "live")) throw createError({ statusCode: 404, statusMessage: "Not found" });
  const sheet = frontDeskSheet(bot);
  setHeader(event, "cache-control", "no-store");
  return {
    code: bot.code,
    businessName: bot.businessName,
    businessType: bot.businessType,
    city: [sheet.area, sheet.city].filter(Boolean).join(", "),
    topics: sheet.facts.map((f) => f.topic).slice(0, 12),
    samples: bot.samples ? JSON.parse(bot.samples) : [],
    waLink: frontDeskWaLink(bot),
    prefill: frontDeskPrefill(bot),
  };
});
