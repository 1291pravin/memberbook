/**
 * Create a front desk bot from a fact sheet (status "draft"). It is reachable
 * on WhatsApp by its code straight away, but its demo page and link are only
 * shared once the verifier marks it "verified".
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const body = await readBody<{ sheet?: unknown; sourceUrls?: unknown; outreachLeadId?: unknown; orgId?: unknown }>(event).catch(() => null);
  const { sheet, problems } = validateFactSheet(body?.sheet);
  if (!sheet) throw createError({ statusCode: 422, statusMessage: problems.join("; ") });
  const sourceUrls = Array.isArray(body?.sourceUrls) ? body!.sourceUrls.filter((u): u is string => typeof u === "string").slice(0, 20) : [];
  const now = new Date().toISOString();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newFrontDeskCode();
    const [bot] = await db.insert(schema.frontDeskBots).values({
      code,
      orgId: Number(body?.orgId) || null,
      outreachLeadId: Number(body?.outreachLeadId) || null,
      businessName: sheet.businessName,
      businessType: sheet.type,
      city: sheet.city,
      sheet: JSON.stringify(sheet),
      sourceUrls: JSON.stringify(sourceUrls),
      status: "draft",
      createdAt: now,
      updatedAt: now,
    }).onConflictDoNothing().returning();
    if (bot) return { bot: { id: bot.id, code: bot.code, status: bot.status, waLink: frontDeskWaLink(bot), demoUrl: `/try/${bot.code}` } };
  }
  throw createError({ statusCode: 500, statusMessage: "Could not make a unique code" });
});
