import type { ReminderRunResult } from "../../utils/reminder-run";

/**
 * Daily automatic fee reminders over the WhatsApp Cloud API (09:00 IST).
 *
 * Sends for orgs that switched on automatic reminders and set a UPI ID, from
 * the org's own connected WhatsApp number (own_number add-on) or, when the
 * Cloud API is switched on (NUXT_WHATSAPP_CLOUD_ENABLED), from MemberBook's.
 *
 * Per fee, on the owner's schedule (/dashboard/reminders): the first reminder
 * goes `reminderStartDay` days after the day it is due (default 0: on the day;
 * a renewal is due the day after the paid period ends), then every
 * `reminderGapDays` days, up to `reminderMaxCount`. Members who tapped "I have
 * paid", members the owner stopped, and businesses that paused are skipped.
 *
 * Each run sends at most DAILY_RUN_SEND_BUDGET messages (Workers Free allows 50
 * fetches per invocation); the rest go out from reminders:continue on the
 * every-10-minutes cron (server/utils/reminder-run.ts).
 *
 * From MemberBook's number a business needs the auto_reminders add-on, gets
 * INCLUDED_REMINDERS a month, and pauses while an add-on bill is overdue.
 *
 * It also sends birthday wishes and "we miss you" notes (server/utils/member-messages.ts).
 *
 * Afterwards it starts the 14-day free trial for businesses that have loaded
 * their members (server/utils/reminder-trials.ts).
 */
export default defineTask({
  meta: {
    name: "reminders:daily",
    description: "Send automatic WhatsApp fee reminders",
  },
  async run() {
    // Sends at most DAILY_RUN_SEND_BUDGET (Workers Free: 50 fetches per
    // invocation); reminders:continue sends the rest every 10 minutes.
    let run: ReminderRunResult | null = null;
    if (await takeReminderRunLock()) {
      try {
        run = await runReminderSends(DAILY_RUN_SEND_BUDGET);
      }
      finally {
        await releaseReminderRunLock();
      }
    }

    // After today's sends: start the free trial for businesses that have loaded
    // their members (first reminders go out tomorrow, so the owner can opt out).
    const trials = await autoStartReminderTrials().catch((err) => {
      console.error("[reminders:daily] auto trials", err);
      return { started: [], askedUpi: [] };
    });

    const summary = `${run ? `orgs=${run.orgs} sent=${run.sent} birthdayMissYou=${run.memberMessages} failed=${run.failed} more=${run.more}` : "skipped (another run holds the lock)"} trialsStarted=${trials.started.join(",") || 0} askedUpi=${trials.askedUpi.join(",") || 0}`;
    console.log(`[reminders:daily] ${summary}`);
    return { result: summary };
  },
});
