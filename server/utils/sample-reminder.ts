import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { addDaysToDate, todayIST } from "./dates";

/**
 * The sample reminder a new owner sees (and can send to their own WhatsApp) before
 * they add anyone: a made-up member, their first fee (or a typical one), due today.
 * Its Pay now button opens a sample pay page signed for this business, so nobody can
 * walk other businesses' names by guessing ids, and nothing on it takes money.
 */

const SAMPLE_NAMES: Record<string, string> = { gym: "Rahul", library: "Priya", tuition: "Aarav", studio: "Neha", clinic: "Amit" };
const SAMPLE_FEES: Record<string, number> = { gym: 100000, library: 80000, tuition: 150000, studio: 120000, clinic: 50000 };

export function sampleMemberName(type: string | null | undefined) {
  return SAMPLE_NAMES[type ?? ""] ?? "Rahul";
}

async function signature(orgId: number): Promise<string> {
  const config = useRuntimeConfig() as unknown as { session?: { password?: string } };
  const secret = String(config.session?.password || "");
  if (secret.length < 16) throw createError({ statusCode: 500, statusMessage: "Session secret is not set" });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`sample-pay:${orgId}`)));
  return [...sig.slice(0, 6)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/** "sample<orgId>x<12 hex>": fits the template's URL button and the pay page's token rule. */
export async function samplePayToken(orgId: number): Promise<string> {
  return `sample${orgId}x${await signature(orgId)}`;
}

/** The business a sample pay token belongs to, or null if it isn't a genuine one. */
export async function orgIdFromSampleToken(token: string): Promise<number | null> {
  const m = /^sample(\d{1,9})x([0-9a-f]{12})$/.exec(token);
  if (!m) return null;
  const orgId = Number(m[1]);
  return (await signature(orgId)) === m[2] ? orgId : null;
}

/** The fee the sample uses: the business's cheapest active plan, else a typical one. */
export async function sampleFee(orgId: number, type: string | null | undefined) {
  const [plan] = await db.select({ name: schema.subscriptionPlans.name, price: schema.subscriptionPlans.price })
    .from(schema.subscriptionPlans)
    .where(and(eq(schema.subscriptionPlans.orgId, orgId), eq(schema.subscriptionPlans.active, true)))
    .orderBy(asc(schema.subscriptionPlans.price))
    .limit(1);
  if (plan && plan.price > 0) return { planName: plan.name, amount: plan.price };
  return { planName: "Monthly", amount: SAMPLE_FEES[type ?? ""] ?? 100000 };
}

/** A renewal that falls due today (a renewal is due the day after its period ends). */
export function sampleDueItem(memberName: string, fee: { planName: string; amount: number }) {
  return {
    kind: "renewal" as const,
    memberName,
    planName: fee.planName,
    amount: fee.amount,
    dueDate: addDaysToDate(todayIST(), -1),
    daysLate: 0,
  };
}
