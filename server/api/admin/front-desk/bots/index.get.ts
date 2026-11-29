import { desc, sql } from "drizzle-orm";

/** All front desk bots with their link, status and how many enquiries they captured. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const bots = await db.select().from(schema.frontDeskBots).orderBy(desc(schema.frontDeskBots.id)).limit(500);
  const counts = await db.select({ botId: schema.frontDeskLeads.botId, n: sql<number>`count(*)` })
    .from(schema.frontDeskLeads)
    .groupBy(schema.frontDeskLeads.botId);
  const leadCount = new Map(counts.map((c) => [c.botId, Number(c.n)]));
  return {
    bots: bots.map((b) => ({
      id: b.id,
      code: b.code,
      businessName: b.businessName,
      businessType: b.businessType,
      city: b.city,
      status: b.status,
      orgId: b.orgId,
      outreachLeadId: b.outreachLeadId,
      verifiedAt: b.verifiedAt,
      verifyReport: b.verifyReport ? JSON.parse(b.verifyReport) : null,
      leads: leadCount.get(b.id) ?? 0,
      waLink: frontDeskWaLink(b),
      demoUrl: `/try/${b.code}`,
      createdAt: b.createdAt,
    })),
  };
});
