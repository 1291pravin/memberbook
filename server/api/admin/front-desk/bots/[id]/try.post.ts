import { eq } from "drizzle-orm";

/**
 * Ask a bot something without WhatsApp: {history: [{role, content}]} returns
 * the reply it would send (same model, prompt and checks as WhatsApp).
 * Used by the verifier's per-bot check and to make demo samples.
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const id = Number(getRouterParam(event, "id"));
  const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.id, id)).limit(1);
  if (!bot) throw createError({ statusCode: 404, statusMessage: "Bot not found" });
  const body = await readBody<{ history?: unknown }>(event).catch(() => null);
  const history = (Array.isArray(body?.history) ? body!.history : [])
    .map((t: { role?: unknown; content?: unknown }) => ({ role: t?.role === "assistant" ? "assistant" : "user", content: String(t?.content ?? "").slice(0, 2000) }) as FrontDeskTurn)
    .filter((t) => t.content)
    .slice(-12);
  if (!history.length || history[history.length - 1]!.role !== "user") throw createError({ statusCode: 400, statusMessage: "history must end with a user message" });
  const ai = frontDeskAi(event);
  if (!ai) throw createError({ statusCode: 503, statusMessage: "Workers AI binding (AI) is not configured" });
  const started = Date.now();
  const result = await frontDeskReply(ai, frontDeskSheet(bot), history);
  return { ...result, ms: Date.now() - started, model: FRONT_DESK_MODEL, promptVersion: FRONT_DESK_PROMPT_VERSION };
});
