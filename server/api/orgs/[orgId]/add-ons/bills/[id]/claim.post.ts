import { and, eq, inArray } from "drizzle-orm";

/**
 * Owner says they paid a bill by UPI. The UPI reference (UTR) is optional:
 * finding a 12-digit number is where owners got stuck, and the payment note
 * ("MemberBook #<bill> <business>") already says whose payment it is.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const id = Number(getRouterParam(event, "id"));
  const body = await readBody<{ upiRef?: string }>(event);
  const upiRef = String(body?.upiRef || "").replace(/\s+/g, "").slice(0, 40);
  if (upiRef && !/^[A-Za-z0-9]{6,40}$/.test(upiRef)) {
    throw createError({ statusCode: 400, statusMessage: "That doesn't look like a UPI reference. Enter the 12-digit number, or leave it empty." });
  }

  const now = new Date().toISOString();
  const updated = await db.update(schema.addOnBills)
    .set({ status: "claimed", upiRef: upiRef || null, claimedAt: now, updatedAt: now })
    .where(and(eq(schema.addOnBills.id, id), eq(schema.addOnBills.orgId, access.orgId), inArray(schema.addOnBills.status, ["due", "claimed"])))
    .returning({ id: schema.addOnBills.id });
  if (!updated.length) throw createError({ statusCode: 404, statusMessage: "Bill not found" });

  const ref = upiRef ? `UPI reference: ${upiRef}.` : `No UPI reference given: look for a payment with the note "MemberBook #${id}".`;
  await sendAdminEmail(event, `Plan bill paid? ${upiRef ? `Check UPI ref ${upiRef}` : `Bill #${id}`}`, `Business ${access.orgId} says they paid bill #${id}. ${ref}\nVerify it on /admin/services.`);
  return { ok: true };
});
