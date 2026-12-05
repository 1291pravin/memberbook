import { sql } from "drizzle-orm";
import { db } from "@nuxthub/db";

// Public: the pay page reports what the member did (opened it, tapped to pay
// by UPI, copied the UPI ID, ...), so owners can see if reminders' links get used.
// Team members of the business and MemberBook's own browsers are not counted.
export default defineEventHandler(async (event) => {
  setHeader(event, "Cache-Control", "no-store");
  const body = await readBody<{ type?: string; detail?: string } | null>(event).catch(() => null);
  const type = String(body?.type ?? "") as PayLinkEventType;
  if (!PAY_LINK_EVENT_TYPES.includes(type) || type === "claim") {
    throw createError({ statusCode: 400, statusMessage: "Unknown step" });
  }
  const token = getRouterParam(event, "token") ?? "";
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(token)) throw createError({ statusCode: 404, statusMessage: "Not found" });
  await enforceRateLimit(`pay-event:${getClientIp(event)}`, { limit: 120, windowSeconds: 3600 });
  const [link] = await db.all<{ id: number; org_id: number }>(sql`SELECT id, org_id FROM payment_links WHERE token = ${token} LIMIT 1`);
  if (!link) throw createError({ statusCode: 404, statusMessage: "Not found" });
  await recordPayLinkEvent(event, { id: Number(link.id), orgId: Number(link.org_id) }, type, body?.detail ?? null);
  return { ok: true };
});
