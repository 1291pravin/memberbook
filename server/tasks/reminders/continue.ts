/**
 * Every 10 minutes: finish today's automatic reminders when the 09:00 IST run
 * stopped at its send budget (Workers Free allows 50 fetches per invocation).
 * Costs one D1 read when there is nothing left to send. See
 * server/utils/reminder-run.ts.
 */
export default defineTask({
  meta: {
    name: "reminders:continue",
    description: "Send the rest of today's automatic reminders",
  },
  async run() {
    const istHour = new Date(Date.now() + 330 * 60000).getUTCHours();
    if (istHour < 9 || istHour >= 21) return { result: "outside sending hours" };
    if (!(await remindersPendingToday())) return { result: "nothing pending" };
    if (!(await takeReminderRunLock())) return { result: "another run holds the lock" };
    try {
      const r = await runReminderSends(CONTINUE_RUN_SEND_BUDGET);
      const summary = `sent=${r.sent} birthdayMissYou=${r.memberMessages} failed=${r.failed} more=${r.more}`;
      console.log(`[reminders:continue] ${summary}`);
      return { result: summary };
    }
    finally {
      await releaseReminderRunLock();
    }
  },
});
