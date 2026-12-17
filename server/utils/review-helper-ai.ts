import type { H3Event } from "h3";
import {
  buildReviewHelperMessages,
  fallbackReviewSuggestions,
  parseReviewSuggestions,
  REVIEW_HELPER_JSON_SCHEMA,
  REVIEW_HELPER_MODEL,
  type ReviewRequest,
} from "~~/shared/utils/review-helper";
import { FRONT_DESK_MODEL_OPTIONS } from "~~/shared/utils/front-desk";

const TIMEOUT_MS = 12_000;

/**
 * Three review drafts for the customer on /review/<token>. Uses Workers AI
 * (free allowance); falls back to plain templates when the model is slow,
 * missing or its drafts fail the checks, so the customer is never stuck.
 */
export async function writeReviewSuggestions(event: H3Event, req: ReviewRequest): Promise<{ suggestions: string[]; ai: boolean }> {
  const ai = frontDeskAi(event);
  if (ai) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const out = await Promise.race([
          ai.run(REVIEW_HELPER_MODEL, {
            messages: buildReviewHelperMessages(req),
            max_tokens: 700,
            temperature: attempt ? 0.4 : 0.8,
            response_format: { type: "json_schema", json_schema: REVIEW_HELPER_JSON_SCHEMA },
            ...(FRONT_DESK_MODEL_OPTIONS[REVIEW_HELPER_MODEL] || {}),
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("model timeout")), TIMEOUT_MS)),
        ]);
        const list = parseReviewSuggestions(workersAiText(out), req.lang);
        if (list.length >= 2) return { suggestions: list, ai: true };
      }
      catch (err) {
        console.error("review helper model failed", String((err as Error)?.message ?? err).slice(0, 200));
      }
    }
  }
  return { suggestions: fallbackReviewSuggestions(req), ai: false };
}
