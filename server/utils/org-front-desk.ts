import { and, asc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

/**
 * A MemberBook business's own WhatsApp assistant (/dashboard/assistant), built
 * on the front desk bot (server/utils/front-desk-bot.ts).
 *
 * The fact sheet is made from what the business already has in MemberBook
 * (name, WhatsApp number, address, active plans and prices) plus the facts the
 * owner typed (timings, facilities, trial or demo class...). Plans are re-read
 * every time the owner saves or the plans change, so the assistant never
 * quotes an old price.
 *
 * Every enquiry it answers becomes a row on the owner's Enquiries page, and the
 * owner is emailed when someone new writes, asks to visit, or asks something
 * the assistant can't answer (at most once per enquiry every 6 hours).
 *
 * It replies from MemberBook's number (customers see "Memberbook"), and only
 * while the business is on Pro (front_desk is a Pro feature) and the owner has
 * switched it on (status "live").
 */

const APP = "https://memberbook.in";
const OWNER_EMAIL_GAP_MS = 6 * 3600000;
/** Owner's test chats on the setup page, per business per day (they use the same AI allowance). */
export const ASSISTANT_TRY_DAILY_CAP = 40;
export const ASSISTANT_MAX_OWNER_FACTS = 30;

export interface OwnerFact {
  topic: string;
  text: string;
}

/** Org type (gym, library, tuition, studio, clinic, other) to the assistant's kind of business. */
export function assistantType(orgType: string): FrontDeskBusinessType {
  if (orgType === "tuition" || orgType === "coaching") return "coaching";
  if (orgType === "library") return "library";
  if (orgType === "gym") return "gym";
  if (orgType === "studio") return "studio";
  return "business";
}

/** Questions customers usually ask, so the owner knows what to fill in. */
export function suggestedTopics(type: FrontDeskBusinessType): { topic: string; hint: string }[] {
  const common = [
    { topic: "Opening hours", hint: "Mon to Sat 6 am to 10 pm, Sunday 7 am to 12 pm" },
    { topic: "How to join", hint: "Come with one ID proof. Pay the first month to start" },
  ];
  const byType: Record<FrontDeskBusinessType, { topic: string; hint: string }[]> = {
    gym: [
      { topic: "Free trial", hint: "One free trial session. Message us the day you want to come" },
      { topic: "Personal training", hint: "Personal trainer ₹3,000 a month extra" },
      { topic: "Facilities", hint: "AC, cardio area, changing rooms, lockers, parking for bikes" },
    ],
    library: [
      { topic: "Shifts", hint: "Morning 6 am to 2 pm, Evening 2 pm to 10 pm, Full day" },
      { topic: "Facilities", hint: "AC, Wi-Fi, charging point at every seat, RO water, lockers" },
      { topic: "Seat booking", hint: "Fixed seat for monthly members. Visit to choose your seat" },
    ],
    coaching: [
      { topic: "Courses and classes", hint: "Class 9 and 10 all subjects, Class 11 and 12 PCM, JEE foundation" },
      { topic: "Batch timings", hint: "Morning batch 7 to 9 am, Evening batch 5 to 7 pm" },
      { topic: "Demo class", hint: "First class free. Tell us the class and subject" },
    ],
    studio: [
      { topic: "Classes", hint: "Yoga 6 am and 7 pm, Zumba 8 am, Dance for kids on weekends" },
      { topic: "Trial class", hint: "First class free for new members" },
      { topic: "Facilities", hint: "Mats provided, changing room, parking" },
    ],
    business: [
      { topic: "Services", hint: "What you offer, in one line each" },
      { topic: "Booking", hint: "How people book a visit or appointment" },
    ],
  };
  return [...common, ...byType[type]];
}

function durationText(type: string, value: number): string {
  const unit = type === "daily" ? "day" : type === "weekly" ? "week" : type === "yearly" ? "year" : "month";
  return value === 1 ? `1 ${unit}` : `${value} ${unit}s`;
}

export function cleanOwnerFacts(input: unknown): OwnerFact[] {
  if (!Array.isArray(input)) return [];
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  return input
    .map(f => ({ topic: str((f as OwnerFact)?.topic, 80), text: str((f as OwnerFact)?.text, 500) }))
    .filter(f => f.topic && f.text)
    .slice(0, ASSISTANT_MAX_OWNER_FACTS);
}

export interface AssistantOrg {
  id: number;
  name: string;
  type: string;
  phone: string | null;
  address: string | null;
  upiId: string | null;
}

export async function loadAssistantOrg(orgId: number): Promise<AssistantOrg | null> {
  const [org] = await db.select({
    id: schema.organizations.id,
    name: schema.organizations.name,
    type: schema.organizations.type,
    phone: schema.organizations.ownerWhatsapp,
    address: schema.organizations.gstAddress,
    upiId: schema.organizations.upiId,
  }).from(schema.organizations).where(eq(schema.organizations.id, orgId)).limit(1);
  return org ?? null;
}

export async function activePlanFacts(orgId: number): Promise<FrontDeskFact[]> {
  const plans = await db.select({
    name: schema.subscriptionPlans.name,
    price: schema.subscriptionPlans.price,
    durationType: schema.subscriptionPlans.durationType,
    durationValue: schema.subscriptionPlans.durationValue,
  }).from(schema.subscriptionPlans)
    .where(and(eq(schema.subscriptionPlans.orgId, orgId), eq(schema.subscriptionPlans.active, true)))
    .orderBy(asc(schema.subscriptionPlans.price))
    .limit(20);
  return plans
    .filter(p => p.price > 0)
    .map(p => ({ topic: `Fee: ${p.name}`, text: `${formatRupees(p.price)} for ${durationText(p.durationType, p.durationValue)}`, source: "plans" }));
}

/** The fact sheet the assistant answers from. */
export function buildAssistantSheet(org: AssistantOrg, planFacts: FrontDeskFact[], ownerFacts: OwnerFact[]): FrontDeskFactSheet {
  const facts: FrontDeskFact[] = [...planFacts, ...ownerFacts.map(f => ({ ...f, source: "owner" }))];
  if (org.upiId) facts.push({ topic: "How to pay", text: "Fees can be paid by UPI. The team sends a pay link once you decide to join.", source: "memberbook" });
  const phone = org.phone?.replace(/\D/g, "").slice(-12) || undefined;
  return {
    businessName: org.name,
    type: assistantType(org.type),
    address: org.address?.trim().slice(0, 300) || undefined,
    phone,
    facts,
  };
}

export async function getOrgAssistant(orgId: number) {
  const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.orgId, orgId)).limit(1);
  return bot ?? null;
}

export function ownerFactsOf(bot: { ownerFacts: string | null } | null): OwnerFact[] {
  if (!bot?.ownerFacts) return [];
  try {
    return cleanOwnerFacts(JSON.parse(bot.ownerFacts));
  }
  catch {
    return [];
  }
}

/** Create or update the business's assistant from its MemberBook data and the owner's facts. */
export async function saveOrgAssistant(orgId: number, ownerFacts: OwnerFact[]) {
  const org = await loadAssistantOrg(orgId);
  if (!org) throw createError({ statusCode: 404, statusMessage: "Business not found" });
  const sheet = buildAssistantSheet(org, await activePlanFacts(orgId), ownerFacts);
  const now = new Date().toISOString();
  const existing = await getOrgAssistant(orgId);
  if (existing) {
    const [bot] = await db.update(schema.frontDeskBots).set({
      businessName: sheet.businessName,
      businessType: sheet.type,
      sheet: JSON.stringify(sheet),
      ownerFacts: JSON.stringify(ownerFacts),
      updatedAt: now,
    }).where(eq(schema.frontDeskBots.id, existing.id)).returning();
    return bot!;
  }
  for (let i = 0; i < 5; i++) {
    try {
      const [bot] = await db.insert(schema.frontDeskBots).values({
        code: newFrontDeskCode(),
        orgId,
        businessName: sheet.businessName,
        businessType: sheet.type,
        sheet: JSON.stringify(sheet),
        ownerFacts: JSON.stringify(ownerFacts),
        status: "draft",
        createdAt: now,
        updatedAt: now,
      }).returning();
      return bot!;
    }
    catch (err) {
      // Another save won the race for this business, or the code was taken: try again.
      const again = await getOrgAssistant(orgId);
      if (again) return saveOrgAssistant(orgId, ownerFacts);
      if (i === 4) throw err;
    }
  }
  throw createError({ statusCode: 500, statusMessage: "Couldn't save the assistant" });
}

/** The sheet with today's plans, prices and contact details (a business's assistant), else the saved one. */
export async function currentAssistantSheet(bot: { orgId: number | null; sheet: string; ownerFacts: string | null }): Promise<FrontDeskFactSheet> {
  if (bot.orgId) {
    const org = await loadAssistantOrg(bot.orgId);
    if (org) return buildAssistantSheet(org, await activePlanFacts(bot.orgId), ownerFactsOf(bot));
  }
  return JSON.parse(bot.sheet) as FrontDeskFactSheet;
}

/** Re-read plans into a live assistant's sheet (after the owner edits plans or settings). */
export async function refreshOrgAssistantSheet(orgId: number) {
  const bot = await getOrgAssistant(orgId);
  if (bot) await saveOrgAssistant(orgId, ownerFactsOf(bot));
}

/** Is this business's assistant allowed to answer right now? */
export async function orgAssistantCanAnswer(bot: { orgId: number | null; status: string }) {
  if (!bot.orgId) return bot.status !== "off";
  return bot.status === "live" && (await isAddOnActive(bot.orgId, "front_desk"));
}

type LeadRow = typeof schema.frontDeskLeads.$inferSelect;

function inquiryNotes(lead: LeadRow): string {
  const parts = ["From your WhatsApp assistant."];
  if (lead.visitTime) parts.push(`Wants to visit: ${lead.visitTime} (please confirm with them).`);
  else if (lead.wantsVisit) parts.push("Wants to visit.");
  if (lead.handoffReason) parts.push(`Needs your reply: ${lead.handoffReason}`);
  if (lead.lastQuestion) parts.push(`Last message: ${lead.lastQuestion}`);
  return parts.map(p => (/[.!?]$/.test(p) ? p : `${p}.`)).join(" ").slice(0, 1000);
}

/**
 * Keep the business's Enquiries row for this chat up to date, and email the
 * owner when it's new, asks to visit, or needs them.
 */
export async function syncAssistantEnquiry(bot: { id: number; orgId: number | null; businessName: string }, leadId: number, news: { isNew: boolean; handoff: boolean; visitAsked: boolean }) {
  if (!bot.orgId) return;
  const [lead] = await db.select().from(schema.frontDeskLeads).where(eq(schema.frontDeskLeads.id, leadId)).limit(1);
  if (!lead) return;
  const name = (lead.name || lead.whatsappName || `+${lead.phone}`).slice(0, 100);
  const interest = [lead.interest, lead.forWhom && lead.forWhom !== "self" ? `for ${lead.forWhom}` : null].filter(Boolean).join(", ").slice(0, 200) || null;
  const phone = lead.phone.replace(/^91(?=\d{10}$)/, "");
  let inquiryId = lead.inquiryId;
  if (inquiryId) {
    const [row] = await db.select({ id: schema.inquiries.id }).from(schema.inquiries)
      .where(and(eq(schema.inquiries.id, inquiryId), eq(schema.inquiries.orgId, bot.orgId))).limit(1);
    if (row) {
      await db.update(schema.inquiries).set({ name, interest, notes: inquiryNotes(lead) }).where(eq(schema.inquiries.id, row.id));
    }
    else inquiryId = null; // the owner deleted it: start a fresh one
  }
  if (!inquiryId) {
    const [row] = await db.insert(schema.inquiries).values({ orgId: bot.orgId, name, phone, interest, notes: inquiryNotes(lead), status: "new" }).returning({ id: schema.inquiries.id });
    inquiryId = row!.id;
    await db.update(schema.frontDeskLeads).set({ inquiryId }).where(eq(schema.frontDeskLeads.id, lead.id));
  }

  const due = !lead.ownerEmailedAt || Date.now() - Date.parse(lead.ownerEmailedAt) > OWNER_EMAIL_GAP_MS;
  if ((news.isNew || news.handoff || news.visitAsked) && due) {
    await db.update(schema.frontDeskLeads).set({ ownerEmailedAt: new Date().toISOString() }).where(eq(schema.frontDeskLeads.id, lead.id));
    await emailOwnerAboutEnquiry(bot.orgId, { name, phone: lead.phone, interest, visitTime: lead.visitTime, handoffReason: news.handoff ? lead.handoffReason : null, lastQuestion: lead.lastQuestion });
  }
}

export function assistantEnquiryEmailText(o: { ownerName: string | null; businessName: string; name: string; phone: string; interest: string | null; visitTime: string | null; handoffReason: string | null; lastQuestion: string | null }) {
  const hi = o.ownerName ? firstName(o.ownerName) : "";
  const lines = [hi ? `Hi ${hi},` : "Hello,"];
  if (o.handoffReason) lines.push(`${o.name} asked your WhatsApp assistant something it couldn't answer, so they're waiting for you: "${o.handoffReason}"`);
  else if (o.visitTime) lines.push(`${o.name} wants to visit ${o.businessName}: ${o.visitTime}. The assistant told them you'll confirm the time.`);
  else lines.push(`${o.name} just messaged ${o.businessName} on WhatsApp and your assistant answered them.`);
  if (o.interest) lines.push(`Interested in: ${o.interest}`);
  if (o.lastQuestion && o.lastQuestion !== o.handoffReason) lines.push(`Their last message: "${o.lastQuestion.slice(0, 300)}"`);
  lines.push(`[Reply to ${o.name} on WhatsApp](https://wa.me/${o.phone})`);
  lines.push(`It's saved in your enquiries: [Open Enquiries](${APP}/dashboard/inquiries)`);
  lines.push("Your assistant answers only from your plans and the facts you gave it. Anything else it passes to you.");
  return lines.join("\n\n");
}

async function emailOwnerAboutEnquiry(orgId: number, e: { name: string; phone: string; interest: string | null; visitTime: string | null; handoffReason: string | null; lastQuestion: string | null }) {
  const rows = await db.all<{ email: string | null; name: string | null; org_name: string }>(sql`
    SELECT u.email, u.name, o.name AS org_name FROM org_memberships om
    JOIN users u ON u.id = om.user_id JOIN organizations o ON o.id = om.org_id
    WHERE om.org_id = ${orgId} AND om.role = 'owner'`);
  for (const o of rows) {
    if (!o.email || !/@/.test(o.email) || /\.invalid$/i.test(o.email)) continue;
    const subject = e.handoffReason
      ? `${e.name} is waiting for your reply on WhatsApp`
      : e.visitTime ? `${e.name} wants to visit: ${e.visitTime}` : `New WhatsApp enquiry: ${e.name}`;
    await sendNewEmail({
      to: o.email,
      name: o.name,
      subject: subject.slice(0, 150),
      text: assistantEnquiryEmailText({ ownerName: o.name, businessName: o.org_name, ...e }),
      by: "system",
    }).catch(err => console.error("[assistant] owner email failed", err));
  }
}

/** Test chats the owner ran on the setup page in the last 24 hours. */
export async function assistantTriesToday(orgId: number): Promise<number> {
  const since = new Date(Date.now() - 24 * 3600000).toISOString();
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(schema.toolEvents)
    .where(and(eq(schema.toolEvents.tool, "assistant"), eq(schema.toolEvents.action, "try"), eq(schema.toolEvents.orgId, orgId), gte(schema.toolEvents.createdAt, since)));
  return Number(row?.n ?? 0);
}

export async function logAssistantTry(orgId: number) {
  const day = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  await db.insert(schema.toolEvents).values({ tool: "assistant", action: "try", orgId, day });
}
