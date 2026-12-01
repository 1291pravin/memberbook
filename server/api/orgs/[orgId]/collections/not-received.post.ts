/**
 * The member tapped "I have paid" but the owner checked and the money hasn't
 * come. Clears the claim: it leaves the "says paid" lists and automatic
 * reminders for this fee resume on the owner's schedule.
 * Body: { subscriptionId, kind: "due" | "renewal" }
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const body = await readBody(event) ?? {};
  const subscriptionId = Number(body.subscriptionId);
  const kind = body.kind;
  if (!Number.isInteger(subscriptionId) || subscriptionId <= 0 || (kind !== "due" && kind !== "renewal")) {
    throw createError({ statusCode: 400, statusMessage: "Subscription and kind are required" });
  }
  await clearPayLinkClaim(access.orgId, subscriptionId, kind);
  return { ok: true };
});
