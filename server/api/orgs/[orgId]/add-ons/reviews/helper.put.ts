import { cleanChips } from "~~/shared/utils/review-helper";

/** AI review helper settings. Body: { on: boolean, chips: string[] }. Owner only. */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  if (!(await isReviewPosterActive(access.orgId))) {
    throw createError({ statusCode: 403, statusMessage: "Switch on the Google review poster first" });
  }
  const body = await readBody<{ on?: unknown; chips?: unknown }>(event);
  const settings = { off: body?.on === false, chips: cleanChips(body?.chips) };
  await saveReviewHelperSettings(access.orgId, settings);
  return { ok: true, helperOn: !settings.off, chips: settings.chips };
});
