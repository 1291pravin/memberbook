import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { peopleWordFor } from "~~/shared/utils/onboarding-goal";

// Public: the page a member opens from a WhatsApp reminder. Shows only what
// they need to pay: business name, their first name, plan and amount.
export default defineEventHandler(async (event) => {
  setHeader(event, "Cache-Control", "no-store");
  setHeader(event, "X-Robots-Tag", "noindex");
  const token = getRouterParam(event, "token") ?? "";
  // The sample a new owner sends to their own WhatsApp: shows the page, takes no money.
  const sampleOrgId = token.startsWith("sample") ? await orgIdFromSampleToken(token) : null;
  if (sampleOrgId) {
    const [org] = await db.select({ name: schema.organizations.name, type: schema.organizations.type, upiId: schema.organizations.upiId, upiPayeeName: schema.organizations.upiPayeeName })
      .from(schema.organizations).where(eq(schema.organizations.id, sampleOrgId)).limit(1);
    if (!org) throw createError({ statusCode: 404, statusMessage: "This payment link is not valid" });
    const fee = await sampleFee(sampleOrgId, org.type);
    return {
      sample: true,
      people: peopleWordFor(org.type),
      orgName: org.name,
      memberFirstName: sampleMemberName(org.type),
      planName: fee.planName,
      kind: "renewal",
      amount: fee.amount,
      paid: false,
      claimed: false,
      upiId: org.upiId,
      onlinePay: false,
      payeeName: org.upiPayeeName || org.name,
      upiLink: null,
    };
  }
  const data = await loadPayLink(token);
  if (!data) throw createError({ statusCode: 404, statusMessage: "This payment link is not valid" });

  const payeeName = data.upiPayeeName || data.orgName;
  const note = `${data.planName} - ${firstName(data.memberName)}`;
  return {
    orgName: data.orgName,
    memberFirstName: firstName(data.memberName),
    planName: data.planName,
    kind: data.link.kind,
    amount: Math.max(0, data.amount),
    paid: data.paid,
    claimed: !!data.link.claimedAt,
    upiId: data.upiId,
    // Owner connected their own Razorpay: the member can pay online and it confirms itself.
    onlinePay: !data.paid && data.amount > 0 && !!data.razorpayKeyId,
    payeeName,
    upiLink: data.upiId && !data.paid
      ? buildUpiLink({ upiId: data.upiId, payeeName, amount: data.amount, note })
      : null,
  };
});
