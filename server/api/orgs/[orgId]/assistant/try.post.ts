/**
 * Body { history: [{role, content}] }: what the assistant would reply, without
 * WhatsApp (same model, prompt and checks). For the owner's test chat on
 * /dashboard/assistant. Uses the saved facts, so save before testing.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const bot = await getOrgAssistant(access.orgId);
  if (!bot) throw createError({ statusCode: 400, statusMessage: "Save your assistant first" });
  const body = await readBody<{ history?: unknown }>(event).catch(() => null);
  const history = (Array.isArray(body?.history) ? body!.history : [])
    .map((t: { role?: unknown; content?: unknown }) => ({ role: t?.role === "assistant" ? "assistant" : "user", content: String(t?.content ?? "").slice(0, 1000) }) as FrontDeskTurn)
    .filter(t => t.content)
    .slice(-12);
  if (!history.length || history[history.length - 1]!.role !== "user") throw createError({ statusCode: 400, statusMessage: "Type a question first" });
  if ((await assistantTriesToday(access.orgId)) >= ASSISTANT_TRY_DAILY_CAP) {
    throw createError({ statusCode: 429, statusMessage: "That's enough test questions for today. Try again tomorrow." });
  }
  const ai = frontDeskAi(event);
  if (!ai) throw createError({ statusCode: 503, statusMessage: "The assistant can't answer right now. Please try again later." });
  await logAssistantTry(access.orgId);
  // Fresh plans and prices for the test too.
  const org = await loadAssistantOrg(access.orgId);
  const sheet = buildAssistantSheet(org!, await activePlanFacts(access.orgId), ownerFactsOf(bot));
  const result = await frontDeskReply(ai, sheet, history);
  return {
    reply: result.answer.reply,
    handoff: result.answer.handoff,
    visitTime: result.answer.lead?.visitTime ?? null,
    fallback: !result.modelReply,
  };
});
