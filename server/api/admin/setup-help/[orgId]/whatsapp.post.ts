import { and, eq } from "drizzle-orm";

/**
 * Offer setup help on WhatsApp to an owner who asked for it at sign-up
 * (organizations.setup_help_consent_at + owner_whatsapp). Uses the approved
 * owner_setup_help template, since they haven't written to us yet.
 * Body: { detail?: string, name?: string }. detail is the middle line about
 * where their setup stands; name overrides the greeting ("there" if unknown).
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const orgId = Number(getRouterParam(event, "orgId"));
  if (!Number.isInteger(orgId) || orgId < 1) throw createError({ statusCode: 400, statusMessage: "Invalid organization" });
  const body = await readBody<{ detail?: string; name?: string }>(event).catch(() => ({} as { detail?: string; name?: string }));
  if (!canSendWhatsAppCloud()) throw createError({ statusCode: 503, statusMessage: "WhatsApp sending is not configured yet" });

  const [org] = await db.select({
    name: schema.organizations.name,
    ownerWhatsapp: schema.organizations.ownerWhatsapp,
    consentAt: schema.organizations.setupHelpConsentAt,
    ownerName: schema.users.name,
  })
    .from(schema.organizations)
    .leftJoin(schema.orgMemberships, and(eq(schema.orgMemberships.orgId, schema.organizations.id), eq(schema.orgMemberships.role, "owner")))
    .leftJoin(schema.users, eq(schema.users.id, schema.orgMemberships.userId))
    .where(eq(schema.organizations.id, orgId)).limit(1);
  if (!org) throw createError({ statusCode: 404, statusMessage: "Organization not found" });
  if (!org.consentAt || !org.ownerWhatsapp) {
    throw createError({ statusCode: 409, statusMessage: "This owner did not ask for WhatsApp setup help" });
  }
  if ((await sharedTemplateStatus(OWNER_SETUP_HELP_TEMPLATE)) !== "APPROVED") {
    throw createError({ statusCode: 409, statusMessage: "The owner_setup_help template isn't approved by Meta yet" });
  }

  const phone = org.ownerWhatsapp.replace(/\D/g, "");
  // Owners often type the business name as their own name; greet them neutrally then.
  const first = (org.ownerName || "").trim().split(/\s+/)[0] || "";
  const sameAsBusiness = (org.ownerName || "").trim().toLowerCase() === org.name.trim().toLowerCase();
  const name = (body?.name || "").trim() || (first && !sameAsBusiness ? first : "there");
  const detail = (body?.detail || "").trim() || "We would be happy to set everything up for you.";
  const text = OWNER_SETUP_HELP_BODY.replace("{{1}}", name).replace("{{2}}", org.name).replace("{{3}}", detail);

  const result = await sendSimpleTemplate(OWNER_SETUP_HELP_TEMPLATE, phone, [name, org.name, detail]);
  await db.insert(schema.whatsappMessages).values({
    waMessageId: result.messageId ?? null,
    direction: "out",
    phone,
    type: "template",
    body: text,
    status: result.ok ? "sent" : "failed",
    error: result.ok ? null : result.error ?? null,
    sentBy: "system", // not "admin": the inbox AI should answer their reply
  });
  // Link the chat to the business so the inbox AI sees their setup.
  await db.insert(schema.whatsappConversations).values({ phone, orgId, updatedAt: new Date().toISOString() })
    .onConflictDoUpdate({ target: schema.whatsappConversations.phone, set: { orgId, updatedAt: new Date().toISOString() } });
  if (result.ok) {
    await db.update(schema.organizations).set({ setupHelpHandledAt: new Date().toISOString() }).where(eq(schema.organizations.id, orgId));
  }
  await recordAdminAuditLog(event, "setup_help_whatsapp", { targetOrgId: orgId, metadata: { ok: result.ok, error: result.error?.slice(0, 300) } });
  if (!result.ok) throw createError({ statusCode: 502, statusMessage: `WhatsApp did not accept the message: ${result.error}` });
  return { ok: true, phone, text };
});
