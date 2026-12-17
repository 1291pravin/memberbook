import { REVIEW_HELPER_ACTIONS, type ReviewHelperAction } from "~~/shared/utils/review-helper";

/** Public beacon from /review/<token>: copied a draft, went on to Google, or chose to write their own. Always 204. */
export default defineEventHandler(async (event) => {
  setResponseStatus(event, 204);
  try {
    if (isBot(getHeader(event, "user-agent") ?? "")) return null;
    const raw = await readRawBody(event);
    if (!raw || raw.length > 200) return null;
    const action = (JSON.parse(raw) as { action?: unknown }).action;
    if (action === "write" || !(REVIEW_HELPER_ACTIONS as readonly unknown[]).includes(action)) return null;
    const org = await getOrgByReviewToken(String(getRouterParam(event, "token") || ""));
    if (!org) return null;
    await enforceRateLimit(`review-helper-ev:${getClientIp(event)}`, { limit: 40, windowSeconds: 3600 });
    await recordReviewHelperEvent(org.id, action as ReviewHelperAction);
  }
  catch {
    // never an error in the browser
  }
  return null;
});
