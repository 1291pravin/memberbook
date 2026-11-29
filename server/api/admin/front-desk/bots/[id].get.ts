import { desc, eq } from "drizzle-orm";

/** One bot: fact sheet, last verifier report, samples and captured enquiries. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const id = Number(getRouterParam(event, "id"));
  const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.id, id)).limit(1);
  if (!bot) throw createError({ statusCode: 404, statusMessage: "Bot not found" });
  const leads = await db.select().from(schema.frontDeskLeads).where(eq(schema.frontDeskLeads.botId, id)).orderBy(desc(schema.frontDeskLeads.updatedAt)).limit(200);
  return {
    bot: {
      ...bot,
      sheet: JSON.parse(bot.sheet),
      sourceUrls: bot.sourceUrls ? JSON.parse(bot.sourceUrls) : [],
      verifyReport: bot.verifyReport ? JSON.parse(bot.verifyReport) : null,
      samples: bot.samples ? JSON.parse(bot.samples) : [],
      waLink: frontDeskWaLink(bot),
      demoUrl: `/try/${bot.code}`,
    },
    leads,
  };
});
