import { sql } from "drizzle-orm";

/** Unread counts for the admin nav badges (WhatsApp + email inbox). Cheap: two indexed counts. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const [row] = await db.all(sql`
    SELECT
      (SELECT COUNT(DISTINCT phone) FROM whatsapp_messages WHERE direction = 'in' AND read_at IS NULL) AS whatsapp,
      (SELECT COUNT(DISTINCT thread_id) FROM email_messages WHERE direction = 'in' AND read_at IS NULL) AS email
  `) as Array<{ whatsapp: number; email: number }>;
  const whatsapp = Number(row?.whatsapp ?? 0);
  const email = Number(row?.email ?? 0);
  return { whatsapp, email, inbox: whatsapp + email };
});
