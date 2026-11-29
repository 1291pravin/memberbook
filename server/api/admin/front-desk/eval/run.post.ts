/**
 * For the verifier (scripts/front-desk-eval.mjs): run one Workers AI request
 * through the app's own AI binding, so tests use the same models and account
 * as production. Admin only.
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const body = await readBody<{ model?: unknown; input?: unknown }>(event).catch(() => null);
  const model = typeof body?.model === "string" ? body.model : "";
  if (!/^@cf\/[\w.\-/]+$/.test(model)) throw createError({ statusCode: 400, statusMessage: "model must be a Workers AI model id (@cf/...)" });
  if (!body?.input || typeof body.input !== "object") throw createError({ statusCode: 400, statusMessage: "input is required" });
  const ai = frontDeskAi(event);
  if (!ai) throw createError({ statusCode: 503, statusMessage: "Workers AI binding (AI) is not configured" });
  const started = Date.now();
  try {
    const out = await ai.run(model, body.input as Record<string, unknown>);
    return { ok: true, ms: Date.now() - started, out };
  }
  catch (err) {
    return { ok: false, ms: Date.now() - started, error: String((err as Error)?.message ?? err).slice(0, 500) };
  }
});
