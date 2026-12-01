import { and, desc, eq, ne } from "drizzle-orm";

/** The business's online joining form: link, settings, plans and the filled forms. */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const form = await ensureJoinForm(access.orgId);
  if (form.created) await recordToolEvent("form_link_made", { orgId: access.orgId });
  const appUrl = String(useRuntimeConfig(event).public.appUrl || "https://memberbook.in").replace(/\/$/, "");

  const cols = {
    id: schema.joinRequests.id,
    name: schema.joinRequests.name,
    phone: schema.joinRequests.phone,
    email: schema.joinRequests.email,
    gender: schema.joinRequests.gender,
    birthDate: schema.joinRequests.birthDate,
    address: schema.joinRequests.address,
    planId: schema.joinRequests.planId,
    startDate: schema.joinRequests.startDate,
    goal: schema.joinRequests.goal,
    health: schema.joinRequests.health,
    healthNote: schema.joinRequests.healthNote,
    emergencyName: schema.joinRequests.emergencyName,
    emergencyRelation: schema.joinRequests.emergencyRelation,
    emergencyPhone: schema.joinRequests.emergencyPhone,
    whatsappConsent: schema.joinRequests.whatsappConsent,
    rulesAcceptedAt: schema.joinRequests.rulesAcceptedAt,
    answers: schema.joinRequests.answers,
    photoKey: schema.joinRequests.photoKey,
    status: schema.joinRequests.status,
    memberId: schema.joinRequests.memberId,
    createdAt: schema.joinRequests.createdAt,
  };
  const [plans, pending, done] = await Promise.all([
    activePlans(access.orgId),
    db.select(cols).from(schema.joinRequests)
      .where(and(eq(schema.joinRequests.orgId, access.orgId), eq(schema.joinRequests.status, "pending")))
      .orderBy(desc(schema.joinRequests.createdAt)).limit(100),
    db.select(cols).from(schema.joinRequests)
      .where(and(eq(schema.joinRequests.orgId, access.orgId), ne(schema.joinRequests.status, "pending")))
      .orderBy(desc(schema.joinRequests.createdAt)).limit(20),
  ]);
  return {
    url: `${appUrl}/join/${form.token}`,
    settings: form.settings,
    plans,
    pending: pending.map((r: typeof pending[number]) => ({ ...r, hasPhoto: !!r.photoKey, photoKey: undefined })),
    done: done.map((r: typeof done[number]) => ({ ...r, hasPhoto: !!r.photoKey, photoKey: undefined })),
    today: todayIST(),
  };
});
