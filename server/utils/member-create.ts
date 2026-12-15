import type { H3Event } from "h3";
import { and, eq } from "drizzle-orm";
import { normalizePhone, validatePhone } from "~~/shared/utils/phone";

export interface NewMemberInput {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  gender?: unknown;
  notes?: unknown;
  fatherName?: unknown;
  address?: unknown;
  batch?: unknown;
  planId?: unknown;
  startDate?: unknown;
  /** An existing member's next fee date, instead of startDate: same rule as quick-add (periodForDueDate). */
  dueDate?: unknown;
  birthDate?: unknown;
  payment?: { amount?: unknown; method?: unknown; date?: unknown; notes?: unknown } | null;
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/**
 * Add a member, with an optional first plan and first payment. Everything is
 * checked before anything is written, so a bad request can't leave a
 * half-created member behind. Used by "Add member" and by the joining form.
 */
export async function createMember(event: H3Event, orgId: number, input: NewMemberInput) {
  const name = text(input.name);
  if (!name) throw createError({ statusCode: 400, statusMessage: "Name is required" });

  const phone = text(input.phone);
  if (phone) {
    const phoneErr = validatePhone(phone);
    if (phoneErr) throw createError({ statusCode: 400, statusMessage: phoneErr });
  }
  const normalizedPhone = phone ? normalizePhone(phone) : null;

  const gender = text(input.gender);
  if (gender && !["male", "female", "other"].includes(gender)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid gender" });
  }

  const payment = input.payment;
  let plan: typeof schema.subscriptionPlans.$inferSelect | undefined;
  let paymentAmount: number | null = null;
  const dueDate = isIsoDate(input.dueDate) ? input.dueDate : null;
  if (dueDate && (dueDate > addDaysToDate(todayIST(), 400) || dueDate < addDaysToDate(todayIST(), -400))) {
    throw createError({ statusCode: 400, statusMessage: "Pick the next fee date within a year" });
  }
  const startDate = input.startDate;
  if (input.planId) {
    if (!dueDate && !isIsoDate(startDate)) {
      throw createError({ statusCode: 400, statusMessage: "A valid start date is required with a plan" });
    }
    [plan] = await db
      .select()
      .from(schema.subscriptionPlans)
      .where(and(eq(schema.subscriptionPlans.id, Number(input.planId)), eq(schema.subscriptionPlans.orgId, orgId)))
      .limit(1);
    if (!plan) throw createError({ statusCode: 404, statusMessage: "Plan not found" });

    if (payment?.amount !== undefined && payment?.amount !== null && payment?.amount !== "" && payment?.amount !== 0) {
      paymentAmount = parsePaymentAmount(payment.amount);
      if (!paymentAmount) {
        throw createError({ statusCode: 400, statusMessage: "Payment amount must be a positive number of paise" });
      }
      if (paymentAmount > plan.price) {
        throw createError({ statusCode: 400, statusMessage: "Payment exceeds the subscription amount" });
      }
      if (payment.method !== undefined && !isPaymentMethod(payment.method)) {
        throw createError({ statusCode: 400, statusMessage: "Invalid payment method" });
      }
      if (payment.date !== undefined && payment.date !== "" && !isIsoDate(payment.date)) {
        throw createError({ statusCode: 400, statusMessage: "Invalid payment date" });
      }
    }
  }

  const [member] = await db.insert(schema.members).values({
    orgId,
    name,
    phone: normalizedPhone,
    email: text(input.email),
    gender: gender || null,
    notes: text(input.notes),
    fatherName: text(input.fatherName),
    birthDate: parseBirthDate(input.birthDate),
    address: text(input.address),
    batch: text(input.batch),
  }).returning();

  let subscription: { planName: string; endDate: string } | null = null;
  let paymentId: number | null = null;
  if (plan && dueDate) {
    // "Already a member, next fee due on <date>": a future date means the current period is paid.
    const today = todayIST();
    const period = periodForDueDate(plan, dueDate, 0, today);
    const status = period.paid >= plan.price ? "paid" : period.paid > 0 ? "partial" : "unpaid";
    subscription = { planName: plan.name, endDate: period.end };
    const [sub] = await db.insert(schema.memberSubscriptions).values({
      orgId,
      memberId: member.id,
      planId: plan.id,
      startDate: period.start,
      endDate: period.end,
      amount: plan.price,
      status: period.end >= today ? "active" : "expired",
      autoRenew: true,
      paymentStatus: status,
    }).returning();
    if (period.paid > 0) {
      await db.insert(schema.payments).values({
        orgId,
        memberId: member.id,
        subscriptionId: sub.id,
        amount: period.paid,
        method: "cash",
        date: period.start,
        notes: "Paid before MemberBook",
      });
    }
  }
  else if (plan && isIsoDate(startDate)) {
    const endDate = calculateEndDate(startDate, plan.durationType, plan.durationValue);
    let paymentStatus = "unpaid";
    if (paymentAmount) paymentStatus = paymentAmount >= plan.price ? "paid" : "partial";
    subscription = { planName: plan.name, endDate };

    const [sub] = await db.insert(schema.memberSubscriptions).values({
      orgId,
      memberId: member.id,
      planId: plan.id,
      startDate,
      endDate,
      amount: plan.price,
      autoRenew: true,
      paymentStatus,
    }).returning();

    if (paymentAmount && payment) {
      const [p] = await db.insert(schema.payments).values({
        orgId,
        memberId: member.id,
        amount: paymentAmount,
        date: isIsoDate(payment.date) ? payment.date : startDate,
        method: isPaymentMethod(payment.method) ? payment.method : "cash",
        notes: text(payment.notes),
        subscriptionId: sub.id,
      }).returning({ id: schema.payments.id });
      queueThankYouReceipt(event, orgId, p?.id);
      paymentId = p?.id ?? null;
    }
  }

  return { member, subscription, paymentId };
}
