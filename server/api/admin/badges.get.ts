import { sql } from "drizzle-orm";

/**
 * Counts for the admin nav badges, refreshed every minute by the admin layout.
 * One cheap query: unread chats and emails, uploads waiting to be loaded,
 * plan bills waiting for us to check, new setup-help asks and follow-ups due.
 */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  // Follow-up dates are stored as IST calendar days.
  const todayIst = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  const [row] = await db.all(sql`
    SELECT
      (SELECT COUNT(DISTINCT phone) FROM whatsapp_messages WHERE direction = 'in' AND read_at IS NULL) AS whatsapp,
      (SELECT COUNT(DISTINCT thread_id) FROM email_messages WHERE direction = 'in' AND read_at IS NULL) AS email,
      (SELECT COUNT(*) FROM data_uploads WHERE status IN ('pending', 'processing')) AS uploads,
      (SELECT COUNT(*) FROM add_on_bills WHERE status IN ('due', 'claimed')) AS bills,
      (SELECT COUNT(*) FROM organizations WHERE setup_help_consent_at IS NOT NULL AND setup_help_handled_at IS NULL) AS setup_help,
      (SELECT COUNT(*) FROM admin_org_crm WHERE follow_up_on IS NOT NULL AND follow_up_on <= ${todayIst}) AS follow_ups
  `) as Array<{ whatsapp: number; email: number; uploads: number; bills: number; setup_help: number; follow_ups: number }>;
  const whatsapp = Number(row?.whatsapp ?? 0);
  const email = Number(row?.email ?? 0);
  return {
    whatsapp,
    email,
    inbox: whatsapp + email,
    uploads: Number(row?.uploads ?? 0),
    bills: Number(row?.bills ?? 0),
    setupHelp: Number(row?.setup_help ?? 0),
    followUps: Number(row?.follow_ups ?? 0),
  };
});
