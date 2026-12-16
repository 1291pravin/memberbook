/**
 * Background art for the daily reels (scripts/reels): one image from Workers AI
 * (free daily allowance, AI binding). Body { prompt, model?, width?, height?, steps? }.
 * Returns { image: base64 JPEG/PNG }. Admin only.
 */
const MODELS: Record<string, (b: Body) => Record<string, unknown>> = {
  "@cf/black-forest-labs/flux-1-schnell": b => ({ prompt: b.prompt, steps: Math.min(8, b.steps || 6) }),
  "@cf/leonardo/lucid-origin": b => ({ prompt: b.prompt, width: b.width || 1080, height: b.height || 1920, num_steps: Math.min(40, b.steps || 25), guidance: 4.5 }),
};
type Body = { prompt?: string; model?: string; width?: number; height?: number; steps?: number };

export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const b = await readBody<Body>(event);
  if (!b.prompt || b.prompt.length > 2000) throw createError({ statusCode: 400, statusMessage: "prompt required (max 2000 chars)" });
  const model = b.model || "@cf/black-forest-labs/flux-1-schnell";
  if (!MODELS[model]) throw createError({ statusCode: 400, statusMessage: `model must be one of ${Object.keys(MODELS).join(", ")}` });
  const ai = frontDeskAi(event);
  if (!ai) throw createError({ statusCode: 503, statusMessage: "Workers AI binding not available" });
  try {
    const out = await ai.run(model, MODELS[model](b)) as { image?: string };
    if (!out.image) throw new Error("no image in result");
    return { image: out.image, model };
  }
  catch (e) {
    throw createError({ statusCode: 502, statusMessage: `Workers AI: ${(e as Error).message}`.slice(0, 300) });
  }
});
