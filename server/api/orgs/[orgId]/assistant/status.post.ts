import { eq } from "drizzle-orm";

/** Body { status: "live" | "off" }: switch the WhatsApp assistant on or off. Owner only; live needs Pro. */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const body = await readBody<{ status?: string }>(event).catch(() => null);
  const status = body?.status;
  if (status !== "live" && status !== "off") throw createError({ statusCode: 400, statusMessage: "status must be live or off" });
  let bot = await getOrgAssistant(access.orgId);
  if (!bot) throw createError({ statusCode: 400, statusMessage: "Set up your assistant first" });
  if (status === "live") {
    await requireAddOn(access.orgId, "front_desk");
    // Pick up any plan or price change before going live.
    bot = await saveOrgAssistant(access.orgId, ownerFactsOf(bot));
    const sheet = frontDeskSheet(bot);
    if (!sheet.facts.length) throw createError({ statusCode: 400, statusMessage: "Add your plans or at least one fact first, so the assistant has something to answer from" });
  }
  await db.update(schema.frontDeskBots).set({ status, updatedAt: new Date().toISOString() }).where(eq(schema.frontDeskBots.id, bot.id));
  return { ok: true, status };
});
