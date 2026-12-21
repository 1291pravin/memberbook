/**
 * Zero tokens, on the shared every-10-minutes cron, acting once an hour (minutes
 * 20-29) between 10:00 and 19:00 IST: at most one check-in email to an owner who
 * stopped using MemberBook 8 to 21 days ago (server/utils/owner-checkin.ts).
 * One a run keeps the Workers Free subrequest budget for reminders and cold email.
 */
export default defineTask({
  meta: {
    name: "owners:checkin",
    description: "One check-in email per business when the owner stops using the app",
  },
  async run() {
    const ist = new Date(Date.now() + 330 * 60000);
    const hour = ist.getUTCHours();
    const minute = ist.getUTCMinutes();
    if (hour < 10 || hour >= 19 || minute < 20 || minute >= 30) return { result: "not this run" };
    const [due] = await checkinCandidates(Date.now(), 1);
    if (!due) return { result: "none due" };
    const r = await sendCheckinEmail(due);
    return { result: `${due.orgId}:${r.ok ? "sent" : `failed ${String(r.error).slice(0, 80)}`}` };
  },
});
