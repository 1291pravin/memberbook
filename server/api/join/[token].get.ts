/** Public: what the online joining form at /join/<token> shows. */
export default defineEventHandler(async (event) => {
  const org = await getOrgByJoinToken(String(getRouterParam(event, "token") || ""));
  if (!org) throw createError({ statusCode: 404, statusMessage: "This joining form link doesn't work" });
  setHeader(event, "Cache-Control", "no-store");
  const plans = await activePlans(org.id);
  return {
    name: org.name,
    type: org.type,
    settings: org.settings,
    plans: plans.map(p => ({ id: p.id, name: p.name, price: p.price, durationType: p.durationType, durationValue: p.durationValue })),
    today: todayIST(),
  };
});
