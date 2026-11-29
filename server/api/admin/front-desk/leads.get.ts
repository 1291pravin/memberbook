import { desc, eq } from "drizzle-orm";

/** Enquiries captured by front desk bots, newest first. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const rows = await db.select({
    lead: schema.frontDeskLeads,
    businessName: schema.frontDeskBots.businessName,
    code: schema.frontDeskBots.code,
  })
    .from(schema.frontDeskLeads)
    .innerJoin(schema.frontDeskBots, eq(schema.frontDeskBots.id, schema.frontDeskLeads.botId))
    .orderBy(desc(schema.frontDeskLeads.updatedAt))
    .limit(300);
  return { leads: rows.map((r) => ({ ...r.lead, businessName: r.businessName, code: r.code })) };
});
