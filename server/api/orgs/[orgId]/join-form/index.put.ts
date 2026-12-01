import { cleanOnlineSettings } from "~~/shared/utils/membership-form";

/** Owner: change what the online joining form asks. */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  await ensureJoinForm(access.orgId);
  const settings = cleanOnlineSettings(await readBody(event));
  await saveJoinFormSettings(access.orgId, settings);
  return { settings };
});
