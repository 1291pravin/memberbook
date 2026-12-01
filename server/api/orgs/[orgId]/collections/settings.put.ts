import { eq } from "drizzle-orm";
import { PAUSED_INDEFINITELY, REMINDER_GAP_DAYS_RANGE, REMINDER_MAX_COUNT_RANGE, REMINDER_START_DAY_CHOICES } from "../../../../utils/collections";

export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const body = await readBody(event) ?? {};

  const updates: Partial<typeof schema.organizations.$inferInsert> = {};

  if (body.upiId !== undefined) {
    const upiId = typeof body.upiId === "string" ? body.upiId.trim() : "";
    if (upiId && !UPI_ID_PATTERN.test(upiId)) {
      throw createError({ statusCode: 400, statusMessage: "That doesn't look like a UPI ID. It should look like name@bank, e.g. 9876543210@ybl." });
    }
    updates.upiId = upiId || null;
  }
  if (body.upiPayeeName !== undefined) {
    const name = typeof body.upiPayeeName === "string" ? body.upiPayeeName.trim().slice(0, 50) : "";
    updates.upiPayeeName = name || null;
  }
  if (body.reminderDaysBefore !== undefined) {
    const days = Number(body.reminderDaysBefore);
    if (!Number.isInteger(days) || days < 0 || days > 15) {
      throw createError({ statusCode: 400, statusMessage: "Reminder days must be between 0 and 15" });
    }
    updates.reminderDaysBefore = days;
  }
  if (body.reminderStartDay !== undefined) {
    const day = Number(body.reminderStartDay);
    if (!(REMINDER_START_DAY_CHOICES as readonly number[]).includes(day)) {
      throw createError({ statusCode: 400, statusMessage: "Choose 2 days before, on the due date, or 1 day after" });
    }
    updates.reminderStartDay = day;
  }
  if (body.reminderMaxCount !== undefined) {
    const n = Number(body.reminderMaxCount);
    if (!Number.isInteger(n) || n < REMINDER_MAX_COUNT_RANGE[0] || n > REMINDER_MAX_COUNT_RANGE[1]) {
      throw createError({ statusCode: 400, statusMessage: "Reminders per fee must be between 1 and 5" });
    }
    updates.reminderMaxCount = n;
  }
  if (body.reminderGapDays !== undefined) {
    const n = Number(body.reminderGapDays);
    if (!Number.isInteger(n) || n < REMINDER_GAP_DAYS_RANGE[0] || n > REMINDER_GAP_DAYS_RANGE[1]) {
      throw createError({ statusCode: 400, statusMessage: "Days between reminders must be between 2 and 7" });
    }
    updates.reminderGapDays = n;
  }
  // Pause: "week" (resumes in 7 days), "off" (until resumed) or null (resume now).
  if (body.pause !== undefined) {
    if (body.pause === null) updates.remindersPausedUntil = null;
    else if (body.pause === "week") updates.remindersPausedUntil = addDaysToDate(todayIST(), 7);
    else if (body.pause === "off") updates.remindersPausedUntil = PAUSED_INDEFINITELY;
    else throw createError({ statusCode: 400, statusMessage: "Unknown pause option" });
  }
  if (body.autoRemindersEnabled !== undefined) {
    const on = body.autoRemindersEnabled === true;
    const sending = await reminderSending(access.orgId);
    if (on) {
      if (!sending.available && !sending.needsAddOn) {
        throw createError({ statusCode: 400, statusMessage: "Automatic WhatsApp reminders are not available yet." });
      }
      const current = await getOrgCollectionSettings(access.orgId);
      const upiId = updates.upiId !== undefined ? updates.upiId : current?.upiId;
      if (!upiId) {
        throw createError({ statusCode: 400, statusMessage: "Add your UPI ID first, so every reminder has a pay link." });
      }
      // From MemberBook's number this is the prepaid ₹199 plan: switching on
      // creates the bill (unless still paid up). Reminders start once the
      // admin verifies the payment; until then sending stays paused.
      if (sending.needsAddOn) await startAddOn(access.orgId, "auto_reminders");
    }
    else if (sending.via !== "own" && (await getOrgPlan(access.orgId)).plan === "autopilot") {
      // Off on Autopilot: stop the plan so no renewal bill comes (Pro stays on: it has more in it), and drop a bill they haven't paid.
      // A paid period is kept, so switching on again within it costs nothing.
      await stopAddOn(access.orgId, "auto_reminders");
      await dropUnpaidPrepaidBill(access.orgId, "auto_reminders");
    }
    updates.autoRemindersEnabled = on;
  }

  if (body.thankYouReceipts !== undefined) {
    updates.thankYouReceipts = body.thankYouReceipts === true;
  }

  if (body.birthdayWishes !== undefined) {
    updates.birthdayWishes = body.birthdayWishes === true;
  }
  if (body.missYouMessages !== undefined) {
    updates.missYouMessages = body.missYouMessages === true;
  }

  if (Object.keys(updates).length === 0) {
    throw createError({ statusCode: 400, statusMessage: "Nothing to update" });
  }

  await db.update(schema.organizations).set(updates).where(eq(schema.organizations.id, access.orgId));
  return { ok: true };
});
