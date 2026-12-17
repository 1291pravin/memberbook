import { parseReviewHelperSettings, reviewChips } from "~~/shared/utils/review-helper";

/** Public: what the AI review helper page needs (name, chips, Google link). */
export default defineEventHandler(async (event) => {
  const org = await getOrgByReviewToken(String(getRouterParam(event, "token") || ""));
  if (!org) throw createError({ statusCode: 404, statusMessage: "This review link doesn't work" });
  setHeader(event, "Cache-Control", "no-store");
  const settings = parseReviewHelperSettings(org.reviewHelper);
  return {
    name: org.name,
    type: org.type,
    googleReviewUrl: org.googleReviewUrl,
    helperOn: !settings.off,
    chips: reviewChips(org.type, settings.chips),
  };
});
