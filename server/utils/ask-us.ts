import type { H3Event } from "h3";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

/**
 * "Ask us" in the app: an owner types a question and the inbox AI answers it.
 * Questions are saved in the owner's support@ email thread (one per address), so
 * the same AI run, rules, hand-over and admin inbox apply, and every answer is
 * also emailed to them. An app question's Message-ID is "app:<orgId>:<random>",
 * which tells the AI which business it came from.
 */

export const ASK_SUBJECT = "Your question in the MemberBook app";
export const ASK_MAX_CHARS = 1500;

export function appMessageId(orgId: number) {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `app:${orgId}:${[...bytes].map(b => b.toString(16).padStart(2, "0")).join("")}`;
}

/** The business an app question came from ("app:<orgId>:..."), or null for a normal email. */
export function appQuestionOrg(messageId: string | null | undefined): number | null {
  const m = /^app:(\d+):/.exec(String(messageId || ""));
  return m ? Number(m[1]) : null;
}

async function ownerEmail(userId: number) {
  const [u] = await db.select({ email: schema.users.email, name: schema.users.name })
    .from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return u?.email ? { address: u.email.trim().toLowerCase(), name: u.name } : null;
}

/** The conversation as the owner sees it in the app: their questions and our answers, oldest first. */
export async function askThread(userId: number) {
  const me = await ownerEmail(userId);
  if (!me) return { messages: [], waiting: false };
  const [thread] = await db.select({ id: schema.emailThreads.id }).from(schema.emailThreads)
    .where(eq(schema.emailThreads.address, me.address)).limit(1);
  if (!thread) return { messages: [], waiting: false };
  const rows = await db.select({
    id: schema.emailMessages.id,
    direction: schema.emailMessages.direction,
    body: schema.emailMessages.body,
    status: schema.emailMessages.status,
    createdAt: schema.emailMessages.createdAt,
  }).from(schema.emailMessages)
    .where(and(eq(schema.emailMessages.threadId, thread.id), inArray(schema.emailMessages.direction, ["in", "out"])))
    .orderBy(desc(schema.emailMessages.id)).limit(30);
  // An answer whose email failed still shows here: the app is where they asked.
  const messages = rows.reverse()
    .map(m => ({ id: m.id, from: m.direction === "in" ? "you" as const : "memberbook" as const, text: m.body, at: m.createdAt }));
  const last = messages[messages.length - 1];
  return { messages, waiting: last?.from === "you" };
}

/** Save an owner's question and start the AI (or hand it to Pravin when it's about money or a complaint). */
export async function askQuestion(event: H3Event, access: { orgId: number; userId: number }, rawText: unknown) {
  const text = typeof rawText === "string" ? rawText.trim() : "";
  if (!text) throw createError({ statusCode: 400, statusMessage: "Type your question" });
  if (text.length > ASK_MAX_CHARS) throw createError({ statusCode: 400, statusMessage: "Please keep it under 1,500 characters" });
  await enforceRateLimit(`ask:user:${access.userId}`, { limit: 10, windowSeconds: 3600 });

  const me = await ownerEmail(access.userId);
  if (!me) throw createError({ statusCode: 400, statusMessage: "Your account has no email address" });
  const now = new Date().toISOString();
  const [thread] = await db.insert(schema.emailThreads)
    .values({ address: me.address, name: me.name, subject: ASK_SUBJECT, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: schema.emailThreads.address, set: { subject: ASK_SUBJECT, updatedAt: now } })
    .returning();
  await db.insert(schema.emailMessages).values({
    threadId: thread!.id,
    direction: "in",
    messageId: appMessageId(access.orgId),
    subject: ASK_SUBJECT,
    body: text,
    status: "received",
  });

  const run = (async () => {
    await sendAdminPush({
      title: `App question: ${me.name || me.address}`,
      body: text.replace(/\s+/g, " ").slice(0, 300),
      url: `/admin/inbox?email=${thread!.id}`,
      tag: `email-${thread!.id}`,
    }).catch(() => null);
    if (thread!.mode === "human") return;
    if (!(await isAutoReplyOn())) return;
    const sensitive = sensitiveReason(text);
    if (sensitive) {
      const env = event.context.cloudflare?.env as Parameters<typeof handOffEmail>[0];
      await handOffEmail(env, thread!.id, { reason: sensitive, by: "system", holdingReply: EMAIL_HOLDING_REPLY });
      return;
    }
    await fireInboxAgent("question from the app's Ask us box", { event });
  })().catch(err => console.error("[ask-us]", err));
  const ctx = event.context.cloudflare?.context as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
  if (ctx?.waitUntil) ctx.waitUntil(run);
  else await run;

  return await askThread(access.userId);
}
