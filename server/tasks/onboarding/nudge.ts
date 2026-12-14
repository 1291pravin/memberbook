/**
 * Zero tokens, on the shared every-10-minutes cron: one WhatsApp setup-help message
 * (approved owner_setup_help template) to owners who asked for setup help at
 * sign-up, 2 to 48 hours ago, and still have fewer than 5 members with a phone and
 * due date (server/utils/setup-help.ts). Mentions what they wanted first. Only
 * 09:00 to 21:00 IST, one a run, once per business (setup_help_handled_at).
 * Their reply goes to the inbox AI.
 */
export default defineTask({
  meta: {
    name: "onboarding:nudge",
    description: "WhatsApp setup help to new owners who asked for it and stopped before adding members",
  },
  async run() {
    const istHour = new Date(Date.now() + 330 * 60000).getUTCHours();
    if (istHour < 9 || istHour >= 21) return { result: "outside 09:00-21:00 IST" };
    if (!canSendWhatsAppCloud()) return { result: "WhatsApp off" };
    // One a run: this cron shares the Workers Free 50-subrequest budget with reminders and cold email.
    const due = await setupHelpNudgeCandidates(Date.now(), 1);
    const out: string[] = [];
    for (const d of due) {
      try {
        const r = await sendSetupHelpWhatsApp(d.orgId, { detail: d.detail });
        out.push(`${d.orgId}:${r.ok ? "sent" : `failed ${r.error?.slice(0, 80)}`}`);
      }
      catch (err) {
        out.push(`${d.orgId}:${err instanceof Error ? err.message.slice(0, 80) : "error"}`);
      }
    }
    return { result: out.length ? out.join(", ") : "none due" };
  },
});
