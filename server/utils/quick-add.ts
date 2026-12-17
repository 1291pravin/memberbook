import type { H3Event } from "h3";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { normalizePhone } from "~~/shared/utils/phone";
import { addDaysToDate, todayIST } from "./dates";
import { isIsoDate } from "./payments";
import { QUICK_PLAN_MONTHS, goalSentence, quickPlanName } from "~~/shared/utils/onboarding-goal";
import { sampleDueItem, sampleFee, sampleMemberName, samplePayToken } from "./sample-reminder";

/**
 * The quick-add screen (/dashboard/quick-add): an owner types the phone, plan and
 * next due date for a few members, so they reach their first reminder in minutes.
 * Also fills in phones and due dates for members loaded with names only.
 */

export const QUICK_ADD_MAX_ROWS = 60;
/** Sample reminders an owner can send to their own WhatsApp per day. */
export const SAMPLE_REMINDERS_PER_DAY = 3;

function demoMemberIds(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const ids = JSON.parse(raw) as { memberIds?: number[] };
    return Array.isArray(ids.memberIds) ? ids.memberIds.map(Number).filter(Number.isInteger) : [];
  }
  catch {
    return [];
  }
}

function idList(ids: number[]) {
  return ids.length ? sql`AND m.id NOT IN (${sql.join(ids.map(id => sql`${id}`), sql`, `)})` : sql``;
}

/** Real members (not sample data) with a phone and a fee period, out of all real members. */
export async function readyCounts(orgId: number, demoDataIds: string | null) {
  const skip = idList(demoMemberIds(demoDataIds));
  const [row] = await db.all<{ total: number; ready: number; with_phone: number; with_due: number }>(sql`
    SELECT COUNT(*) AS total,
      SUM(CASE WHEN COALESCE(TRIM(m.phone), '') != '' AND EXISTS (SELECT 1 FROM member_subscriptions ms WHERE ms.member_id = m.id) THEN 1 ELSE 0 END) AS ready,
      SUM(CASE WHEN COALESCE(TRIM(m.phone), '') != '' THEN 1 ELSE 0 END) AS with_phone,
      SUM(CASE WHEN EXISTS (SELECT 1 FROM member_subscriptions ms WHERE ms.member_id = m.id) THEN 1 ELSE 0 END) AS with_due
    FROM members m WHERE m.org_id = ${orgId} AND m.status = 'active' ${skip}`);
  return {
    total: Number(row?.total ?? 0),
    ready: Number(row?.ready ?? 0),
    withPhone: Number(row?.with_phone ?? 0),
    withDueDate: Number(row?.with_due ?? 0),
  };
}

export async function getQuickAddState(orgId: number) {
  const [org] = await db.select({
    name: schema.organizations.name,
    type: schema.organizations.type,
    goal: schema.organizations.onboardingGoal,
    ownerWhatsapp: schema.organizations.ownerWhatsapp,
    upiId: schema.organizations.upiId,
    demoDataIds: schema.organizations.demoDataIds,
  }).from(schema.organizations).where(eq(schema.organizations.id, orgId)).limit(1);
  if (!org) throw createError({ statusCode: 404, statusMessage: "Business not found" });

  const plans = await db.select({
    id: schema.subscriptionPlans.id,
    name: schema.subscriptionPlans.name,
    price: schema.subscriptionPlans.price,
    durationType: schema.subscriptionPlans.durationType,
    durationValue: schema.subscriptionPlans.durationValue,
  }).from(schema.subscriptionPlans)
    .where(and(eq(schema.subscriptionPlans.orgId, orgId), eq(schema.subscriptionPlans.active, true)))
    .orderBy(schema.subscriptionPlans.price);

  // Members still missing a phone or a fee period (e.g. a names-only register), oldest first.
  const skip = idList(demoMemberIds(org.demoDataIds));
  const pending = await db.all<{ id: number; name: string; phone: string | null; has_due: number }>(sql`
    SELECT m.id, m.name, m.phone,
      EXISTS (SELECT 1 FROM member_subscriptions ms WHERE ms.member_id = m.id) AS has_due
    FROM members m
    WHERE m.org_id = ${orgId} AND m.status = 'active' ${skip}
      AND (COALESCE(TRIM(m.phone), '') = '' OR NOT EXISTS (SELECT 1 FROM member_subscriptions ms WHERE ms.member_id = m.id))
    ORDER BY m.id
    LIMIT ${QUICK_ADD_MAX_ROWS}`);

  return {
    business: { name: org.name, type: org.type },
    goal: org.goal,
    goalSentence: goalSentence(org.goal),
    hasOwnerWhatsapp: !!org.ownerWhatsapp,
    hasUpi: !!org.upiId,
    plans,
    pending: pending.map(m => ({ id: m.id, name: m.name, phone: m.phone, hasDueDate: !!m.has_due })),
    counts: await readyCounts(orgId, org.demoDataIds),
  };
}

export interface QuickAddRow {
  memberId?: unknown;
  name?: unknown;
  phone?: unknown;
  planId?: unknown;
  /** A fee typed on the screen instead of an existing plan: rupees and months. */
  newPlan?: { price?: unknown; months?: unknown } | null;
  dueDate?: unknown;
}

interface CleanRow {
  index: number;
  memberId: number | null;
  name: string;
  phone: string | null;
  planKey: string | null; // "id:<n>" or "new:<paise>:<months>"
  dueDate: string | null;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Check every row first, so one bad row doesn't leave half a save behind. */
export function cleanQuickAddRows(rows: QuickAddRow[], today: string): { rows: CleanRow[]; errors: { index: number; error: string }[] } {
  const out: CleanRow[] = [];
  const errors: { index: number; error: string }[] = [];
  const maxDue = addDaysToDate(today, 400);
  const minDue = addDaysToDate(today, -400);
  rows.forEach((r, index) => {
    const memberId = Number(r.memberId) || null;
    const name = str(r.name).slice(0, 100);
    const rawPhone = str(r.phone);
    const dueDate = str(r.dueDate) || null;
    let planKey: string | null = null;
    if (Number(r.planId) > 0) planKey = `id:${Number(r.planId)}`;
    else if (r.newPlan && (str(String(r.newPlan.price ?? "")) || r.newPlan.months)) {
      const rupees = Number(String(r.newPlan.price ?? "").replace(/[,₹\s]/g, ""));
      const months = Number(r.newPlan.months);
      if (!Number.isFinite(rupees) || rupees <= 0 || rupees > 1000000) return errors.push({ index, error: "Enter the fee in rupees" });
      if (!(QUICK_PLAN_MONTHS as readonly number[]).includes(months)) return errors.push({ index, error: "Pick how often the fee is paid" });
      planKey = `new:${Math.round(rupees * 100)}:${months}`;
    }
    // A completely empty row is just skipped.
    if (!memberId && !name && !rawPhone && !planKey && !dueDate) return;
    if (!memberId && !name) return errors.push({ index, error: "Add a name" });
    let phone: string | null = null;
    if (rawPhone) {
      phone = normalizePhone(rawPhone);
      if (!phone) return errors.push({ index, error: "Enter a 10-digit mobile number" });
    }
    if (dueDate && (!isIsoDate(dueDate) || dueDate > maxDue || dueDate < minDue)) return errors.push({ index, error: "Pick the next fee date" });
    if (dueDate && !planKey) return errors.push({ index, error: "Pick a plan for the due date" });
    if (planKey && !dueDate) return errors.push({ index, error: "Pick the next fee date" });
    out.push({ index, memberId, name, phone, planKey, dueDate });
  });
  return { rows: out, errors };
}

/**
 * Save the quick-add rows: new members, or phones/plans/due dates for members
 * already loaded. Returns how many were saved and the member to preview a
 * reminder for (the one whose fee comes soonest).
 */
export async function saveQuickAdd(event: H3Event, access: { orgId: number; role: string }, rawRows: unknown) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) throw createError({ statusCode: 400, statusMessage: "Nothing to save" });
  if (rawRows.length > QUICK_ADD_MAX_ROWS) throw createError({ statusCode: 400, statusMessage: `At most ${QUICK_ADD_MAX_ROWS} at a time` });
  const orgId = access.orgId;
  const today = todayIST();
  const { rows, errors } = cleanQuickAddRows(rawRows as QuickAddRow[], today);
  if (errors.length) return { saved: 0, errors, previewMemberId: null };
  if (!rows.length) throw createError({ statusCode: 400, statusMessage: "Nothing to save" });

  // Plans: existing ones must be this business's; typed fees reuse a matching plan or make one.
  const plans = await db.select().from(schema.subscriptionPlans).where(eq(schema.subscriptionPlans.orgId, orgId));
  const planByKey = new Map<string, typeof plans[number]>();
  for (const p of plans) planByKey.set(`id:${p.id}`, p);
  const newKeys = [...new Set(rows.map(r => r.planKey).filter((k): k is string => !!k && k.startsWith("new:")))];
  for (const key of newKeys) {
    const [, paiseStr, monthsStr] = key.split(":");
    const paise = Number(paiseStr);
    const months = Number(monthsStr);
    const same = plans.find(p => p.active && p.price === paise && ((p.durationType === "monthly" && p.durationValue === months) || (months === 12 && p.durationType === "yearly" && p.durationValue === 1)));
    if (same) {
      planByKey.set(key, same);
      continue;
    }
    if (access.role !== "owner") throw createError({ statusCode: 403, statusMessage: "Only the owner can add a new fee plan" });
    const base = quickPlanName(months);
    const taken = new Set(plans.map(p => p.name.toLowerCase().trim()));
    const name = taken.has(base.toLowerCase()) ? `${base} ₹${(paise / 100).toLocaleString("en-IN")}` : base;
    const [created] = await db.insert(schema.subscriptionPlans).values({ orgId, name, price: paise, durationType: "monthly", durationValue: months }).returning();
    plans.push(created!);
    planByKey.set(key, created!);
    await autoCompleteOnboardingStep(orgId, "plansSetupCompleted");
  }
  for (const r of rows) {
    if (r.planKey && !planByKey.get(r.planKey)) return { saved: 0, errors: [{ index: r.index, error: "That plan no longer exists" }], previewMemberId: null };
  }

  // Existing members must belong to this business.
  const existingIds = rows.map(r => r.memberId).filter((id): id is number => !!id);
  const existing = existingIds.length
    ? await db.all<{ id: number; phone: string | null; has_sub: number }>(sql`
        SELECT m.id, m.phone, EXISTS (SELECT 1 FROM member_subscriptions ms WHERE ms.member_id = m.id) AS has_sub
        FROM members m WHERE m.org_id = ${orgId} AND m.id IN (${sql.join(existingIds.map(id => sql`${id}`), sql`, `)})`)
    : [];
  const existingById = new Map(existing.map(m => [m.id, m]));
  for (const r of rows) {
    if (r.memberId && !existingById.has(r.memberId)) return { saved: 0, errors: [{ index: r.index, error: "Member not found" }], previewMemberId: null };
  }

  let saved = 0;
  let preview: { memberId: number; due: string } | null = null;
  for (const r of rows) {
    let memberId = r.memberId;
    if (memberId) {
      const m = existingById.get(memberId)!;
      const patch: Partial<typeof schema.members.$inferInsert> = {};
      if (r.phone && r.phone !== m.phone) patch.phone = r.phone;
      if (r.name) patch.name = r.name;
      if (Object.keys(patch).length) await db.update(schema.members).set(patch).where(and(eq(schema.members.id, memberId), eq(schema.members.orgId, orgId)));
      // A member who already has a fee period keeps it: the screen only adds what's missing.
      if (m.has_sub) r.planKey = null;
    }
    else {
      const [created] = await db.insert(schema.members).values({ orgId, name: r.name, phone: r.phone }).returning({ id: schema.members.id });
      memberId = created!.id;
    }
    if (r.planKey && r.dueDate) {
      const plan = planByKey.get(r.planKey)!;
      const period = periodForDueDate(plan, r.dueDate, 0, today);
      const status = period.paid >= plan.price ? "paid" : period.paid > 0 ? "partial" : "unpaid";
      const [sub] = await db.insert(schema.memberSubscriptions).values({
        orgId,
        memberId,
        planId: plan.id,
        startDate: period.start,
        endDate: period.end,
        amount: plan.price,
        status: period.end >= today ? "active" : "expired",
        autoRenew: true,
        paymentStatus: status,
      }).returning({ id: schema.memberSubscriptions.id });
      if (period.paid > 0) {
        await db.insert(schema.payments).values({
          orgId,
          memberId,
          subscriptionId: sub!.id,
          amount: period.paid,
          method: "cash",
          date: period.start,
          notes: "Paid before MemberBook (added on the quick-add screen)",
        });
      }
      if (r.phone || existingById.get(memberId)?.phone) {
        if (!preview || r.dueDate < preview.due) preview = { memberId, due: r.dueDate };
      }
    }
    saved++;
  }
  return { saved, errors: [], previewMemberId: preview?.memberId ?? null };
}

/**
 * The reminder a member would get for their current fee, exactly as WhatsApp shows
 * it, with their pay link. Picks the soonest fee among members with a phone when
 * no member is given.
 */
export async function reminderPreview(orgId: number, memberId?: number | null) {
  const org = await getOrgCollectionSettings(orgId);
  if (!org) throw createError({ statusCode: 404, statusMessage: "Business not found" });
  const rows = await db.all<{ member_id: number; member_name: string; phone: string | null; sub_id: number; plan_name: string; start_date: string; end_date: string; amount: number; paid: number }>(sql`
    SELECT m.id AS member_id, m.name AS member_name, m.phone, ms.id AS sub_id, sp.name AS plan_name,
      ms.start_date, ms.end_date, ms.amount,
      COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.subscription_id = ms.id), 0) AS paid
    FROM member_subscriptions ms
    JOIN members m ON m.id = ms.member_id
    JOIN subscription_plans sp ON sp.id = ms.plan_id
    WHERE ms.org_id = ${orgId} AND m.status = 'active' AND COALESCE(TRIM(m.phone), '') != ''
      ${memberId ? sql`AND m.id = ${memberId}` : sql``}
      AND ms.end_date = (SELECT MAX(end_date) FROM member_subscriptions x WHERE x.member_id = m.id)
    ORDER BY ms.end_date
    LIMIT 1`);
  const r = rows[0];
  if (!r) return null;
  const today = todayIST();
  const owed = Math.max(Number(r.amount) - Number(r.paid), 0);
  // Money still owed on this period: a "due" reminder from its start; otherwise the renewal.
  const kind: CollectionKind = owed > 0 && r.start_date <= today ? "due" : "renewal";
  const item = {
    key: `${kind}:${r.sub_id}`,
    kind,
    memberId: r.member_id,
    memberName: r.member_name,
    memberPhone: r.phone,
    subscriptionId: r.sub_id,
    planName: r.plan_name,
    amount: kind === "due" ? owed : Number(r.amount),
    dueDate: kind === "due" ? r.start_date : r.end_date,
    daysLate: 0,
    overdue: false,
    remindersSent: 0,
    lastRemindedAt: null,
    lastAttemptAt: null,
    lastSystemFailAt: null,
    claimedAt: null,
    payToken: null,
    remindersStopped: false,
  } satisfies CollectionItem;
  await ensurePaymentLinks(orgId, [item]);
  const v = reminderV2Parts(item, org);
  const vars: [string, string, string, string, string, string] = [v.name, v.orgName, v.emoji, v.what, v.amount, v.due];
  return {
    memberId: r.member_id,
    memberName: r.member_name,
    payDate: formatShortDate(payDueDate(item)),
    text: fillTemplate(REMINDER_V2_BODY, vars),
    vars,
    payToken: item.payToken!,
    payUrl: payPageUrl(item.payToken!),
    hasUpi: !!org.upiId,
  };
}

/**
 * The same reminder for a made-up member, for owners who haven't added anyone yet:
 * they see (and can send themselves) what members get before typing anything.
 */
export async function sampleReminderPreview(orgId: number) {
  const org = await getOrgCollectionSettings(orgId);
  if (!org) throw createError({ statusCode: 404, statusMessage: "Business not found" });
  const memberName = sampleMemberName(org.type);
  const item = sampleDueItem(memberName, await sampleFee(orgId, org.type));
  const payToken = await samplePayToken(orgId);
  const v = reminderV2Parts(item, org);
  const vars: [string, string, string, string, string, string] = [v.name, v.orgName, v.emoji, v.what, v.amount, v.due];
  return {
    memberId: 0,
    memberName,
    payDate: formatShortDate(payDueDate(item)),
    text: fillTemplate(REMINDER_V2_BODY, vars),
    vars,
    payToken,
    payUrl: payPageUrl(payToken),
    hasUpi: !!org.upiId,
    isSample: true,
  };
}

/** Send the preview to the owner's own WhatsApp (they gave us the number at sign-up). */
export async function sendSampleReminder(orgId: number, memberId: number | null, phoneInput: unknown, sample = false) {
  if (!canSendWhatsAppCloud()) throw createError({ statusCode: 503, statusMessage: "WhatsApp sending isn't switched on yet" });
  const [org] = await db.select({ ownerWhatsapp: schema.organizations.ownerWhatsapp })
    .from(schema.organizations).where(eq(schema.organizations.id, orgId)).limit(1);
  let local = org?.ownerWhatsapp ? normalizePhone(org.ownerWhatsapp) : null;
  const typed = str(phoneInput);
  if (typed) {
    local = normalizePhone(typed);
    if (!local) throw createError({ statusCode: 400, statusMessage: "Enter your 10-digit WhatsApp number" });
  }
  if (!local) throw createError({ statusCode: 400, statusMessage: "Add your WhatsApp number" });
  if (!org?.ownerWhatsapp) {
    await db.update(schema.organizations).set({ ownerWhatsapp: `+91${local}` }).where(eq(schema.organizations.id, orgId));
  }
  const to = `91${local}`;

  const since = new Date(Date.now() - 86400000).toISOString();
  const [{ n }] = await db.all<{ n: number }>(sql`
    SELECT COUNT(*) AS n FROM whatsapp_messages
    WHERE phone = ${to} AND direction = 'out' AND sent_by = 'sample' AND created_at > ${since}`) as [{ n: number }];
  if (Number(n) >= SAMPLE_REMINDERS_PER_DAY) throw createError({ statusCode: 429, statusMessage: "You've sent 3 samples today. Try again tomorrow." });

  const preview = sample ? await sampleReminderPreview(orgId) : await reminderPreview(orgId, memberId);
  if (!preview) throw createError({ statusCode: 400, statusMessage: "Add a member with a phone and due date first" });
  const result = await sendFeeReminderV2(to, preview.vars, preview.payToken);
  await db.insert(schema.whatsappMessages).values({
    waMessageId: result.messageId ?? null,
    direction: "out",
    phone: to,
    type: "template",
    body: `[Sample for the owner] ${preview.text}`,
    status: result.ok ? "sent" : "failed",
    error: result.ok ? null : result.error ?? null,
    sentBy: "sample",
  });
  await db.insert(schema.whatsappConversations).values({ phone: to, orgId, updatedAt: new Date().toISOString() })
    .onConflictDoUpdate({ target: schema.whatsappConversations.phone, set: { orgId, updatedAt: new Date().toISOString() } });
  if (!result.ok) throw createError({ statusCode: 502, statusMessage: "WhatsApp didn't accept the message. Please try again in a minute." });
  return { ok: true, sentTo: `+91 ${local.slice(0, 5)} ${local.slice(5)}` };
}

/** What the "Ask us" AI and the follow-up messages need to know about a business. */
export async function accountSnapshot(orgId: number) {
  const [org] = await db.select({
    id: schema.organizations.id,
    name: schema.organizations.name,
    type: schema.organizations.type,
    goal: schema.organizations.onboardingGoal,
    upiId: schema.organizations.upiId,
    ownerWhatsapp: schema.organizations.ownerWhatsapp,
    demoDataIds: schema.organizations.demoDataIds,
    createdAt: schema.organizations.createdAt,
  }).from(schema.organizations).where(eq(schema.organizations.id, orgId)).limit(1);
  if (!org) return null;
  const [plans, uploads, counts, plan] = await Promise.all([
    db.select({ name: schema.subscriptionPlans.name, price: schema.subscriptionPlans.price, durationType: schema.subscriptionPlans.durationType, durationValue: schema.subscriptionPlans.durationValue })
      .from(schema.subscriptionPlans).where(and(eq(schema.subscriptionPlans.orgId, orgId), eq(schema.subscriptionPlans.active, true))),
    db.select({ status: schema.dataUploads.status, createdAt: schema.dataUploads.createdAt, message: schema.dataUploads.message })
      .from(schema.dataUploads).where(eq(schema.dataUploads.orgId, orgId)).orderBy(desc(schema.dataUploads.createdAt)).limit(3),
    readyCounts(orgId, org.demoDataIds),
    getOrgPlan(orgId).catch(() => null),
  ]);
  return {
    businessName: org.name,
    type: org.type,
    signedUpAt: org.createdAt,
    wantsFirst: org.goal ?? "didn't say",
    plans: plans.map(p => `${p.name}: ₹${(p.price / 100).toLocaleString("en-IN")} every ${p.durationValue} ${p.durationType.replace(/ly$/, "").replace("dai", "day")}${p.durationValue > 1 ? "s" : ""}`),
    members: counts,
    upiIdSet: !!org.upiId,
    ownerWhatsappSet: !!org.ownerWhatsapp,
    memberBookPlan: plan ? { plan: plan.plan, inTrial: plan.inTrial, trialEndsOn: plan.trialEndsOn } : null,
    uploads: uploads.map(u => ({ status: u.status, at: u.createdAt, message: u.message })),
  };
}
