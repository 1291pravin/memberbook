import type { H3Event } from "h3";
import { and, asc, eq, gte, sql } from "drizzle-orm";

/**
 * WhatsApp AI front desk for coaching centres and libraries, on MemberBook's
 * own number.
 *
 * How a chat reaches a bot: the business's wa.me link pre-fills a message like
 * "Hi Shiksha Point Classes! ... (ref SPC7K2)". When a message carries a bot's
 * code, the sender's chat is pinned to that bot (front_desk_chats) and every
 * message they send for the next 24 hours is answered by it, instead of by
 * MemberBook's own inbox AI. "stop" or "memberbook" leaves the bot.
 *
 * How a reply is made (answerFrontDesk): Cloudflare Workers AI (binding AI,
 * model FRONT_DESK_MODEL) reads the fact sheet and the chat, returns JSON, and
 * the reply must pass checkFrontDeskReply (no number, phone or link that isn't
 * in the fact sheet) before it is sent. A reply that fails twice is replaced by
 * a safe "the team will get back to you" and logged as a hand-over. Every
 * reply is a whatsapp_messages row (sent_by "front_desk"), so /admin/inbox
 * shows the whole chat.
 *
 * The prompt, parsing and checks live in shared/utils/front-desk.ts so the
 * verifier (scripts/front-desk-eval.mjs) tests exactly this code path.
 */

/** A chat stays with its bot this long after the last message. */
const CHAT_TTL_MS = 24 * 3600000;
/** Replies per contact per hour, so a loop or a spammer can't drain the AI allowance. */
const MAX_REPLIES_PER_HOUR = 20;
/** Bot replies per day across all bots (Workers AI free allowance is ~10,000 neurons/day, ~15 per reply). */
export const FRONT_DESK_DAILY_CAP = 400;
/** Per attempt; two attempts plus sending must fit in the ~30 s a Worker may run after responding. */
const MODEL_TIMEOUT_MS = 12000;

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = /\(ref ([A-Z0-9]{6})\)|\bref[:\s#-]+([A-Z0-9]{6})\b/i;
const EXIT_RE = /^\s*(stop|exit|memberbook)\s*[.!]*\s*$/i;

export type FrontDeskBot = typeof schema.frontDeskBots.$inferSelect;

export function newFrontDeskCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export function frontDeskSheet(bot: FrontDeskBot): FrontDeskFactSheet {
  return JSON.parse(bot.sheet) as FrontDeskFactSheet;
}

/** The message a customer's WhatsApp pre-fills when they tap the business's link. */
export function frontDeskPrefill(bot: Pick<FrontDeskBot, "businessName" | "businessType" | "code">): string {
  const asks: Record<string, string> = {
    library: "I'd like to know about seats and fees.",
    coaching: "I'd like to know about courses and fees.",
    gym: "I'd like to know about membership and fees.",
    studio: "I'd like to know about classes and fees.",
  };
  const ask = asks[bot.businessType] ?? "I'd like to know more.";
  return `Hi ${bot.businessName}! ${ask} (ref ${bot.code})`;
}

export function frontDeskWaLink(bot: Pick<FrontDeskBot, "businessName" | "businessType" | "code">): string {
  return `https://wa.me/${MEMBERBOOK_WHATSAPP}?text=${encodeURIComponent(frontDeskPrefill(bot))}`;
}

/** Remove the "(ref CODE)" tag before the model sees the message. */
export function stripFrontDeskRef(text: string): string {
  return text.replace(/\s*\(ref [A-Z0-9]{6}\)\s*/gi, " ").trim();
}

/**
 * Should this incoming message go to a front desk bot? Pins or switches the
 * chat when the message carries a code; returns null for MemberBook's own inbox.
 */
export async function routeToFrontDesk(phone: string, body: string, messageAt?: string, now = new Date()): Promise<FrontDeskBot | null> {
  const nowIso = now.toISOString();
  // The chat starts with this message (its WhatsApp timestamp is a little before now).
  const startIso = messageAt && messageAt < nowIso ? messageAt : nowIso;
  const m = body.match(CODE_RE);
  const code = (m?.[1] || m?.[2] || "").toUpperCase();
  if (code) {
    const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.code, code)).limit(1);
    if (bot && (await orgAssistantCanAnswer(bot))) {
      await db.insert(schema.frontDeskChats)
        .values({ phone, botId: bot.id, startedAt: startIso, lastAt: nowIso })
        .onConflictDoUpdate({ target: schema.frontDeskChats.phone, set: { botId: bot.id, startedAt: startIso, lastAt: nowIso } });
      return bot;
    }
  }
  const [chat] = await db.select().from(schema.frontDeskChats).where(eq(schema.frontDeskChats.phone, phone)).limit(1);
  if (!chat) return null;
  if (EXIT_RE.test(body) || now.getTime() - Date.parse(chat.lastAt) > CHAT_TTL_MS) {
    await db.delete(schema.frontDeskChats).where(eq(schema.frontDeskChats.phone, phone));
    return null;
  }
  const [bot] = await db.select().from(schema.frontDeskBots).where(eq(schema.frontDeskBots.id, chat.botId)).limit(1);
  if (!bot || !(await orgAssistantCanAnswer(bot))) {
    // The business switched its assistant off or left Pro: MemberBook's own inbox answers instead.
    await db.delete(schema.frontDeskChats).where(eq(schema.frontDeskChats.phone, phone));
    return null;
  }
  await db.update(schema.frontDeskChats).set({ lastAt: nowIso }).where(eq(schema.frontDeskChats.phone, phone));
  return bot;
}

/** The chat with this bot so far, oldest first, as model turns. */
async function chatHistory(phone: string): Promise<FrontDeskTurn[]> {
  const [chat] = await db.select().from(schema.frontDeskChats).where(eq(schema.frontDeskChats.phone, phone)).limit(1);
  if (!chat) return [];
  const rows = await db.select({ direction: schema.whatsappMessages.direction, body: schema.whatsappMessages.body })
    .from(schema.whatsappMessages)
    .where(and(eq(schema.whatsappMessages.phone, phone), gte(schema.whatsappMessages.createdAt, chat.startedAt)))
    .orderBy(asc(schema.whatsappMessages.createdAt), asc(schema.whatsappMessages.id));
  const turns: FrontDeskTurn[] = [];
  for (const r of rows) {
    if (r.direction !== "in" && r.direction !== "out") continue;
    const content = r.direction === "in" ? stripFrontDeskRef(r.body) : r.body;
    if (!content) continue;
    const role = r.direction === "in" ? "user" : "assistant";
    // Several messages in a row from the same side read as one turn.
    const last = turns[turns.length - 1];
    if (last?.role === role) last.content += `\n${content}`;
    else turns.push({ role, content });
  }
  while (turns.length && turns[0]!.role !== "user") turns.shift();
  return turns.slice(-12);
}

interface WorkersAiResult {
  response?: unknown;
  choices?: { message?: { content?: unknown } }[];
  usage?: { neurons?: number };
}

interface AiBinding {
  run: (model: string, input: Record<string, unknown>) => Promise<WorkersAiResult>;
}

export function frontDeskAi(event: H3Event): AiBinding | null {
  const env = event.context.cloudflare?.env as { AI?: AiBinding } | undefined;
  if (env?.AI) return env.AI;
  // Local dev has no AI binding: use a Workers AI proxy if one is set (EVAL_PROXY_URL / EVAL_PROXY_SECRET).
  if (import.meta.dev && process.env.EVAL_PROXY_URL) {
    return {
      run: async (model, input) => {
        const res = await fetch(process.env.EVAL_PROXY_URL!, {
          method: "POST",
          headers: { "authorization": `Bearer ${process.env.EVAL_PROXY_SECRET}`, "content-type": "application/json" },
          body: JSON.stringify({ model, input }),
        });
        const j = await res.json() as { ok: boolean; out?: WorkersAiResult; error?: string };
        if (!j.ok) throw new Error(j.error || `proxy HTTP ${res.status}`);
        return j.out ?? {};
      },
    };
  }
  return null;
}

/** Text out of a Workers AI result (old `response` shape or OpenAI-style choices). */
export function workersAiText(out: WorkersAiResult | null | undefined): string {
  if (!out) return "";
  if (typeof out.response === "string") return out.response;
  if (out.response && typeof out.response === "object") return JSON.stringify(out.response);
  const msg = out.choices?.[0]?.message;
  if (msg) return typeof msg.content === "string" ? msg.content : msg.content ? JSON.stringify(msg.content) : "";
  return "";
}

export interface FrontDeskResult {
  answer: FrontDeskAnswer;
  /** False when the safe fallback was used instead of the model's reply. */
  modelReply: boolean;
  problems: string[];
}

/** One reply from the bot for a chat (no sending). Used by WhatsApp and by "try it" pages. */
export async function frontDeskReply(ai: AiBinding, sheet: FrontDeskFactSheet, history: FrontDeskTurn[], customerPhone?: string): Promise<FrontDeskResult> {
  const problems: string[] = [];
  const lastUser = [...history].reverse().find((t) => t.role === "user")?.content ?? "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const input = buildFrontDeskModelInput(FRONT_DESK_MODEL, sheet, history);
      if (attempt) input.temperature = 0;
      // Workers keep running only ~30 s after the webhook returns, so don't wait forever.
      const out = await Promise.race([
        ai.run(FRONT_DESK_MODEL, input),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("model took over 12 s")), MODEL_TIMEOUT_MS)),
      ]);
      const answer = parseFrontDeskAnswer(workersAiText(out));
      if (!answer) {
        problems.push("model gave no usable answer");
        continue;
      }
      const check = checkFrontDeskReply(answer.reply, sheet, history, { customerPhone });
      if (check.ok) return { answer, modelReply: true, problems };
      problems.push(...check.problems);
    }
    catch (err) {
      problems.push(`model error: ${String((err as Error)?.message ?? err).slice(0, 200)}`);
    }
  }
  return {
    answer: { reply: frontDeskFallbackReply(sheet, devanagariShare(lastUser) > 0.3), handoff: true, handoffReason: `reply failed checks: ${problems.join("; ").slice(0, 300)}` },
    modelReply: false,
    problems,
  };
}

async function repliesSince(phone: string | null, sinceIso: string): Promise<number> {
  const conds = [eq(schema.whatsappMessages.direction, "out"), eq(schema.whatsappMessages.sentBy, "front_desk"), gte(schema.whatsappMessages.createdAt, sinceIso)];
  if (phone) conds.push(eq(schema.whatsappMessages.phone, phone));
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(schema.whatsappMessages).where(and(...conds));
  return Number(row?.n ?? 0);
}

async function saveLead(bot: FrontDeskBot, phone: string, whatsappName: string | null, lastQuestion: string, answer: FrontDeskAnswer) {
  const now = new Date().toISOString();
  const lead = answer.lead ?? {};
  const [existing] = await db.select().from(schema.frontDeskLeads)
    .where(and(eq(schema.frontDeskLeads.botId, bot.id), eq(schema.frontDeskLeads.phone, phone))).limit(1);
  const values = {
    whatsappName: whatsappName ?? existing?.whatsappName ?? null,
    name: lead.name?.slice(0, 100) ?? existing?.name ?? null,
    forWhom: lead.forWhom?.slice(0, 100) ?? existing?.forWhom ?? null,
    interest: lead.interest?.slice(0, 200) ?? existing?.interest ?? null,
    wantsVisit: Boolean(lead.wantsVisit || lead.visitTime || existing?.wantsVisit),
    visitTime: lead.visitTime?.slice(0, 100) ?? existing?.visitTime ?? null,
    lastQuestion: lastQuestion.slice(0, 500),
    handoffReason: answer.handoff ? (answer.handoffReason || lastQuestion).slice(0, 300) : existing?.handoffReason ?? null,
    updatedAt: now,
  };
  let leadId = existing?.id;
  if (existing) {
    await db.update(schema.frontDeskLeads).set({ ...values, messages: existing.messages + 1 }).where(eq(schema.frontDeskLeads.id, existing.id));
  }
  else {
    const [row] = await db.insert(schema.frontDeskLeads).values({ botId: bot.id, phone, ...values, messages: 1, createdAt: now }).onConflictDoNothing().returning({ id: schema.frontDeskLeads.id });
    leadId = row?.id;
  }
  if (bot.orgId && leadId) {
    // A MemberBook business's own assistant: keep its Enquiries row current and tell the owner.
    await syncAssistantEnquiry(bot, leadId, {
      isNew: !existing,
      handoff: answer.handoff,
      visitAsked: Boolean(lead.visitTime && lead.visitTime !== existing?.visitTime),
    }).catch(err => console.error("[front-desk] enquiry sync failed", err));
  }
}

/** Answer the contact's latest message as this bot and send it on WhatsApp. */
export async function answerFrontDesk(event: H3Event, bot: FrontDeskBot, phone: string, whatsappName: string | null) {
  const sheet = await currentAssistantSheet(bot);
  const history = await chatHistory(phone);
  const lastQuestion = history[history.length - 1]?.role === "user" ? history[history.length - 1]!.content : "";
  if (!lastQuestion) return { sent: false, reason: "nothing to answer" };

  const hourAgo = new Date(Date.now() - 3600000).toISOString();
  const dayStart = new Date(new Date().toISOString().slice(0, 10)).toISOString();
  const ai = frontDeskAi(event);
  let result: FrontDeskResult;
  if (!ai || (await repliesSince(phone, hourAgo)) >= MAX_REPLIES_PER_HOUR || (await repliesSince(null, dayStart)) >= FRONT_DESK_DAILY_CAP) {
    result = {
      answer: { reply: frontDeskFallbackReply(sheet, devanagariShare(lastQuestion) > 0.3), handoff: true, handoffReason: ai ? "reply limit reached" : "AI not configured" },
      modelReply: false,
      problems: [],
    };
  }
  else {
    result = await frontDeskReply(ai, sheet, history, phone);
  }
  if (!result.modelReply) console.warn("[front-desk]", bot.code, phone.slice(-4), result.answer.handoffReason);

  const sent = await sendLoggedText(phone, result.answer.reply, "front_desk");
  await saveLead(bot, phone, whatsappName, lastQuestion, result.answer);
  return { sent: sent.ok, reason: sent.error, handoff: result.answer.handoff };
}

/** Answer after the webhook has returned (Meta wants a fast 200). */
export function answerFrontDeskSoon(event: H3Event, bot: FrontDeskBot, phone: string, whatsappName: string | null) {
  const job = answerFrontDesk(event, bot, phone, whatsappName).catch((err) => console.error("[front-desk] answer failed", err));
  const ctx = event.context.cloudflare?.context as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
  if (ctx?.waitUntil) ctx.waitUntil(job);
  else if (typeof event.waitUntil === "function") event.waitUntil(job);
  return job;
}
