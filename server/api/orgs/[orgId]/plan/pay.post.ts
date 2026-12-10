/** Pay for the current paid plan now (during the trial, before the renewal bill exists). */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const plan = await getOrgPlan(access.orgId);
  if (!plan.addOnKey) throw createError({ statusCode: 400, statusMessage: "You're on the Free plan" });
  const bill = await createEarlyRenewalBill(access.orgId, plan.addOnKey);
  if (!bill) throw createError({ statusCode: 400, statusMessage: "Could not make the bill. Please try again." });
  return { ok: true, billId: bill.id };
});
