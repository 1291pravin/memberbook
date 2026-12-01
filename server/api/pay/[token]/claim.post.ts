// Public: the member taps "I have paid". The owner is emailed, sees it at the top
// of Fees due and confirms; automatic reminders stop for this payment.
export default defineEventHandler(async (event) => {
  await enforceRateLimit(`pay-claim:${getClientIp(event)}`, { limit: 20, windowSeconds: 3600 });
  const data = await loadPayLink(getRouterParam(event, "token") ?? "");
  if (!data) throw createError({ statusCode: 404, statusMessage: "This payment link is not valid" });
  if (!data.paid && await markPayLinkClaimed(data.link.id)) {
    // Tell the owner straight away so they can check their UPI app and confirm.
    runSoon(event, emailOwnerAboutPaidClaim({
      orgId: data.link.orgId,
      memberName: data.memberName,
      planName: data.planName,
      kind: data.link.kind,
      amount: data.amount,
      claimedAt: new Date().toISOString(),
    }).catch(err => console.error("[paid-claim-email]", err)));
  }
  return { ok: true };
});
