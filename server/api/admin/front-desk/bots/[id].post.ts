import { eq } from "drizzle-orm";

const STATUSES = ["draft", "verified", "failed", "live", "off"];

/**
 * Update a bot: its fact sheet, status, verifier report or demo samples.
 * "verified" needs a verifier report that passed (see scripts/front-desk-eval.mjs
 * --bot), so no demo goes out without a passing check.
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const id = Number(getRouterParam(event, "id"));
  const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.id, id)).limit(1);
  if (!bot) throw createError({ statusCode: 404, statusMessage: "Bot not found" });
  const body = await readBody<{ sheet?: unknown; status?: unknown; verifyReport?: unknown; samples?: unknown }>(event).catch(() => null);
  const set: Partial<typeof schema.frontDeskBots.$inferInsert> = { updatedAt: new Date().toISOString() };

  if (body?.sheet !== undefined) {
    const { sheet, problems } = validateFactSheet(body.sheet);
    if (!sheet) throw createError({ statusCode: 422, statusMessage: problems.join("; ") });
    set.sheet = JSON.stringify(sheet);
    set.businessName = sheet.businessName;
    set.businessType = sheet.type;
    set.city = sheet.city;
    // A changed fact sheet needs a fresh check.
    if (bot.status === "verified") set.status = "draft";
  }
  if (body?.verifyReport !== undefined) {
    set.verifyReport = JSON.stringify(body.verifyReport).slice(0, 20000);
    set.verifiedAt = new Date().toISOString();
  }
  if (Array.isArray(body?.samples)) {
    const samples = body!.samples
      .map((s: { q?: unknown; a?: unknown }) => ({ q: String(s?.q ?? "").slice(0, 300), a: String(s?.a ?? "").slice(0, 700) }))
      .filter((s) => s.q && s.a)
      .slice(0, 6);
    set.samples = JSON.stringify(samples);
  }
  if (body?.status !== undefined) {
    const status = String(body.status);
    if (!STATUSES.includes(status)) throw createError({ statusCode: 400, statusMessage: `status must be one of ${STATUSES.join(", ")}` });
    if (status === "verified" || status === "live") {
      const report = (set.verifyReport ? JSON.parse(set.verifyReport) : bot.verifyReport ? JSON.parse(bot.verifyReport) : null) as { gatePassed?: boolean } | null;
      if (!report?.gatePassed) throw createError({ statusCode: 409, statusMessage: "This bot has no passing verifier report. Run scripts/front-desk-eval.mjs --bot first." });
      if (set.sheet && set.sheet !== bot.sheet) throw createError({ statusCode: 409, statusMessage: "The fact sheet changed: verify again before marking it verified." });
    }
    set.status = status;
  }
  await db.update(schema.frontDeskBots).set(set).where(eq(schema.frontDeskBots.id, id));
  return { ok: true };
});
