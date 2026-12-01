import { and, eq } from "drizzle-orm";
import { blob } from "@nuxthub/blob";
import { FITNESS_GOALS, HEALTH_CONDITIONS } from "~~/shared/utils/membership-form";

/**
 * Add the person from a filled joining form as a member, with the plan and
 * start date the owner confirms (and an optional first payment).
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const id = Number(getRouterParam(event, "requestId"));
  if (!Number.isInteger(id) || id <= 0) throw createError({ statusCode: 400, statusMessage: "Invalid form" });
  const [req] = await db.select().from(schema.joinRequests)
    .where(and(eq(schema.joinRequests.id, id), eq(schema.joinRequests.orgId, access.orgId))).limit(1);
  if (!req) throw createError({ statusCode: 404, statusMessage: "Form not found" });
  if (req.status !== "pending") throw createError({ statusCode: 409, statusMessage: "This form was already handled" });

  // Claim it first, so a double tap can't add the same person twice.
  const claimed = await db.update(schema.joinRequests).set({ status: "adding" })
    .where(and(eq(schema.joinRequests.id, id), eq(schema.joinRequests.status, "pending")))
    .returning({ id: schema.joinRequests.id });
  if (!claimed.length) throw createError({ statusCode: 409, statusMessage: "This form was already handled" });

  const body = (await readBody(event)) || {};
  const notes: string[] = [];
  if (req.goal) notes.push(`Goal: ${FITNESS_GOALS.find(g => g.key === req.goal)?.en ?? req.goal}`);
  if (req.health !== null) {
    const ticked = (req.health || "").split(",").filter(Boolean).map((k: string) => HEALTH_CONDITIONS.find(c => c.key === k)?.en ?? k);
    notes.push(`Health: ${ticked.length ? ticked.join(", ") : "nothing ticked"}${req.healthNote ? ` (${req.healthNote})` : ""}`);
  }
  if (req.emergencyName || req.emergencyPhone) {
    notes.push(`Emergency contact: ${[req.emergencyName, req.emergencyRelation ? `(${req.emergencyRelation})` : null, req.emergencyPhone].filter(Boolean).join(" ")}`);
  }
  try {
    for (const a of JSON.parse(req.answers || "[]") as { q: string; a: string }[]) notes.push(`${a.q}: ${a.a}`);
  }
  catch {
    // no answers
  }
  notes.push(`Joining form ${req.createdAt.slice(0, 10)}: agreed to rules${req.whatsappConsent ? ", OK with WhatsApp reminders" : ", did NOT tick WhatsApp reminders"}`);

  try {
    const { member, subscription } = await createMember(event, access.orgId, {
      name: req.name,
      phone: req.phone,
      email: req.email,
      gender: req.gender,
      birthDate: req.birthDate,
      address: req.address,
      notes: notes.join(" · "),
      planId: body.planId || null,
      startDate: body.startDate,
      payment: body.payment ?? null,
    });

    if (!req.whatsappConsent) {
      await db.update(schema.members).set({ remindersStoppedAt: new Date().toISOString() }).where(eq(schema.members.id, member.id));
    }

    // Move the photo under the member, where the app looks for it.
    if (req.photoKey) {
      try {
        const file = await blob.get(req.photoKey);
        if (file) {
          const uploaded = await blob.put(`members/${access.orgId}/${member.id}`, file, { addRandomSuffix: true, contentType: file.type || "image/webp" });
          const thumb = await blob.get(memberThumbKey(req.photoKey));
          if (thumb) await blob.put(memberThumbKey(uploaded.pathname), thumb, { contentType: thumb.type || "image/webp" });
          await db.update(schema.members).set({ photoKey: uploaded.pathname }).where(eq(schema.members.id, member.id));
          await blob.del([req.photoKey, memberThumbKey(req.photoKey)]).catch(() => {});
        }
      }
      catch (err) {
        console.warn("join photo move failed", err);
      }
    }

    await db.update(schema.joinRequests).set({ status: "added", memberId: member.id, handledAt: new Date().toISOString(), photoKey: null })
      .where(eq(schema.joinRequests.id, id));
    await recordToolEvent("form_member_added", { orgId: access.orgId });
    return { memberId: member.id, subscription };
  }
  catch (err) {
    await db.update(schema.joinRequests).set({ status: "pending" }).where(eq(schema.joinRequests.id, id));
    throw err;
  }
});
