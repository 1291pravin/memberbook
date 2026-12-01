import { and, eq, gte, sql } from "drizzle-orm";
import { blob, ensureBlob } from "@nuxthub/blob";
import { GOAL_KEYS, HEALTH_KEYS, choiceOptions } from "~~/shared/utils/membership-form";
import { normalizePhone, validatePhone } from "~~/shared/utils/phone";

const MAX_PER_ORG_PER_DAY = 60;

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Public: someone fills a business's online joining form. It waits for the owner to add them. */
export default defineEventHandler(async (event) => {
  const token = String(getRouterParam(event, "token") || "");
  const org = await getOrgByJoinToken(token);
  if (!org) throw createError({ statusCode: 404, statusMessage: "This joining form link doesn't work" });
  await enforceRateLimit(`join:${getClientIp(event)}`, { limit: 12, windowSeconds: 3600 });
  setHeader(event, "Cache-Control", "no-store");

  const form = await readFormData(event);
  if (text(form.get("website"), 200)) return { ok: true }; // honeypot: bots fill every field

  const fail = (msg: string) => {
    throw createError({ statusCode: 400, statusMessage: msg });
  };
  const s = org.settings;

  const name = text(form.get("name"), 80).replace(/\s+/g, " ");
  if (name.length < 2) fail("Please write your full name");
  const phoneRaw = text(form.get("phone"), 20);
  const phoneErr = phoneRaw ? validatePhone(phoneRaw) : "Please give your mobile number";
  if (phoneErr) fail(phoneErr);
  const phone = normalizePhone(phoneRaw)!;

  const email = text(form.get("email"), 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("That email doesn't look right");
  const gender = text(form.get("gender"), 10);
  if (gender && !["male", "female", "other"].includes(gender)) fail("Invalid gender");
  const birthDate = parseBirthDate(text(form.get("birthDate"), 10));
  const address = text(form.get("address"), 200);

  const today = todayIST();
  let planId: number | null = Number(text(form.get("planId"), 12)) || null;
  if (planId) {
    const plans = await activePlans(org.id);
    if (!plans.some(p => p.id === planId)) planId = null;
  }
  let startDate: string | null = text(form.get("startDate"), 10) || null;
  if (startDate && (!isIsoDate(startDate) || startDate < addDaysToDate(today, -31) || startDate > addDaysToDate(today, 90))) startDate = null;

  const goalRaw = text(form.get("goal"), 20);
  const goal = s.goals && (GOAL_KEYS as string[]).includes(goalRaw) ? goalRaw : null;
  const health = s.health
    ? text(form.get("health"), 200).split(",").filter(k => (HEALTH_KEYS as string[]).includes(k)).join(",")
    : null;
  const healthNote = s.health ? text(form.get("healthNote"), 300) || null : null;
  if (s.health && form.get("fitDeclared") !== "1") fail("Please confirm the health declaration");

  let emergencyName: string | null = null;
  let emergencyRelation: string | null = null;
  let emergencyPhone: string | null = null;
  if (s.emergency) {
    emergencyName = text(form.get("emergencyName"), 80) || null;
    emergencyRelation = text(form.get("emergencyRelation"), 40) || null;
    const ep = text(form.get("emergencyPhone"), 20);
    if (ep) {
      const err = validatePhone(ep);
      if (err) fail(`Emergency contact: ${err}`);
      emergencyPhone = normalizePhone(ep);
    }
  }

  // The owner's own questions: q0..q4, matched to the form's current questions.
  const answers: { q: string; a: string }[] = [];
  s.questions.forEach((q, i) => {
    let a = text(form.get(`q${i}`), 200);
    if (q.type === "yesno" && a && !["Yes", "No"].includes(a)) a = "";
    if (q.type === "choice" && a && !choiceOptions(q.options).includes(a)) a = "";
    if (a) answers.push({ q: q.label, a });
  });

  if (form.get("rulesAccepted") !== "1") fail("Please agree to the rules to send the form");
  const whatsappConsent = form.get("whatsappConsent") === "1";

  // Limits: one waiting form per phone, and a daily cap per business against floods.
  const [dupe] = await db.select({ id: schema.joinRequests.id }).from(schema.joinRequests)
    .where(and(eq(schema.joinRequests.orgId, org.id), eq(schema.joinRequests.phone, phone), eq(schema.joinRequests.status, "pending"))).limit(1);
  if (dupe) return { ok: true, already: true };
  const [todayCount] = await db.select({ n: sql<number>`count(*)` }).from(schema.joinRequests)
    .where(and(eq(schema.joinRequests.orgId, org.id), gte(schema.joinRequests.createdAt, new Date(Date.now() - 86400000).toISOString())));
  if (Number(todayCount?.n ?? 0) >= MAX_PER_ORG_PER_DAY) {
    throw createError({ statusCode: 429, statusMessage: "Too many forms today. Please give your details at the desk." });
  }

  const photo = s.photo ? form.get("photo") : null;
  const thumb = s.photo ? form.get("thumb") : null;
  const hasPhoto = photo instanceof File && photo.size > 0;
  if (hasPhoto) ensureBlob(photo, { maxSize: "2MB", types: ["image/jpeg", "image/png", "image/webp"] });
  const hasThumb = hasPhoto && thumb instanceof File && thumb.size > 0;
  if (hasThumb) ensureBlob(thumb as File, { maxSize: "128KB", types: ["image/jpeg", "image/png", "image/webp"] });

  const [row] = await db.insert(schema.joinRequests).values({
    orgId: org.id,
    name,
    phone,
    email: email || null,
    gender: gender || null,
    birthDate,
    address: address || null,
    planId,
    startDate,
    goal,
    health,
    healthNote,
    emergencyName,
    emergencyRelation,
    emergencyPhone,
    whatsappConsent,
    rulesAcceptedAt: new Date().toISOString(),
    answers: answers.length ? JSON.stringify(answers) : null,
  }).returning({ id: schema.joinRequests.id });

  if (hasPhoto) {
    try {
      const uploaded = await blob.put(`${joinPhotoKeyPrefix(org.id)}${row!.id}`, photo, { addRandomSuffix: true, contentType: photo.type });
      if (hasThumb) await blob.put(memberThumbKey(uploaded.pathname), thumb as File, { contentType: (thumb as File).type });
      await db.update(schema.joinRequests).set({ photoKey: uploaded.pathname }).where(eq(schema.joinRequests.id, row!.id));
    }
    catch (err) {
      console.warn("join photo upload failed", err); // the form still counts without the photo
    }
  }

  await recordToolEvent("form_filled", { orgId: org.id });
  emailOwnersAboutJoinSoon(event, org.id, row!.id);
  return { ok: true };
});
