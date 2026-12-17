import { cleanChip, MAX_NOTE_LENGTH, REVIEW_LANGS, type ReviewLang } from "~~/shared/utils/review-helper";

/**
 * Public: three review drafts from what the customer picked.
 * Body: { liked: string[], note?: string, lang: "en" | "hinglish" | "hi", preview?: boolean }.
 * Limits keep the free Workers AI allowance safe: 12 an hour per phone, 150 a day per business.
 */
export default defineEventHandler(async (event) => {
  const org = await getOrgByReviewToken(String(getRouterParam(event, "token") || ""));
  if (!org) throw createError({ statusCode: 404, statusMessage: "This review link doesn't work" });
  const body = await readBody<{ liked?: unknown; note?: unknown; lang?: unknown; preview?: unknown }>(event);
  const liked = (Array.isArray(body?.liked) ? body.liked : []).map(cleanChip).filter(Boolean).slice(0, 8);
  const note = String(body?.note ?? "").replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE_LENGTH);
  const lang: ReviewLang = (REVIEW_LANGS as readonly unknown[]).includes(body?.lang) ? body!.lang as ReviewLang : "en";
  if (!liked.length && !note) throw createError({ statusCode: 400, statusMessage: "Tap at least one thing you liked, or write a few words" });

  await enforceRateLimit(`review-helper:ip:${getClientIp(event)}`, { limit: 12, windowSeconds: 3600 });
  await enforceRateLimit(`review-helper:org:${org.id}`, { limit: 150, windowSeconds: 86400 });

  const result = await writeReviewSuggestions(event, { businessName: org.name, businessType: org.type, liked, note, lang });
  if (body?.preview !== true && !isBot(getHeader(event, "user-agent") ?? "")) {
    try {
      await recordReviewHelperEvent(org.id, "write");
    }
    catch (e) {
      console.error("review helper event failed", e);
    }
  }
  return result;
});
