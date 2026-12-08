import { blob } from "@nuxthub/blob";

/**
 * Meta WhatsApp Cloud API: sends fee reminders from MemberBook's own business
 * number, with the gym's name inside each message.
 *
 * Off unless NUXT_WHATSAPP_CLOUD_ENABLED=true and the access token and phone
 * number id are set. Until then the app uses tap-to-send (wa.me links from the
 * owner's own phone).
 */

interface CloudConfig {
  enabled: boolean | string;
  accessToken: string;
  phoneNumberId: string;
  appSecret: string;
  webhookVerifyToken: string;
  templateName: string;
  templateLanguage: string;
  apiVersion: string;
  /** WhatsApp Business Account id, used to link webhooks (found from the token when empty). */
  businessAccountId?: string;
  /** Meta app id, needed to upload the profile photo. */
  appId?: string;
}

export function getWhatsAppCloudConfig(): CloudConfig {
  const c = useRuntimeConfig().whatsappCloud as CloudConfig;
  // Secrets pasted with a trailing newline still work in Graph URLs but break
  // id comparisons (e.g. the webhook treating our own number as a business's).
  return { ...c, phoneNumberId: String(c.phoneNumberId ?? "").trim(), businessAccountId: String(c.businessAccountId ?? "").trim() };
}

export function isWhatsAppCloudEnabled(): boolean {
  const c = getWhatsAppCloudConfig();
  const on = c.enabled === true || c.enabled === "true";
  return on && !!c.accessToken && !!c.phoneNumberId;
}

export interface TemplateSendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Send the approved fee reminder template. Body variables, in order:
 * {{1}} member first name, {{2}} business name, {{3}} what is due
 * (e.g. "Monthly membership renewal"), {{4}} due date text, {{5}} amount.
 * The URL button's dynamic suffix is the pay link token (/pay/{{1}}).
 */
/**
 * Who a message goes out from. Defaults to MemberBook's own number; a
 * business that connected its own WhatsApp (embedded signup) passes its own
 * phone number id, token and template here.
 */
export interface WhatsAppSender {
  phoneNumberId: string;
  accessToken: string;
  templateName?: string;
  templateLanguage?: string;
}

export async function sendFeeReminderTemplate(to: string, body: [string, string, string, string, string], payToken: string, sender?: WhatsAppSender): Promise<TemplateSendResult> {
  const base = getWhatsAppCloudConfig();
  const c = sender
    ? { ...base, ...sender, templateName: sender.templateName || base.templateName, templateLanguage: sender.templateLanguage || base.templateLanguage }
    : base;
  // Template variables may not contain newlines, tabs or 4+ spaces in a row.
  const clean = (s: string) => s.replace(/[\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, 200);

  try {
    const res = await fetch(`https://graph.facebook.com/${c.apiVersion || "v22.0"}/${c.phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${c.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name: c.templateName || "fee_reminder",
          language: { code: c.templateLanguage || "en" },
          components: [
            { type: "body", parameters: body.map(text => ({ type: "text", text: clean(text) })) },
            { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: payToken }] },
          ],
        },
      }),
    });
    const data = await res.json().catch(() => ({})) as {
      messages?: { id: string }[];
      error?: { message?: string; code?: number };
    };
    if (!res.ok || !data.messages?.[0]?.id) {
      return { ok: false, error: `${data.error?.code ?? res.status}: ${data.error?.message ?? "Unknown error"}`.slice(0, 500) };
    }
    return { ok: true, messageId: data.messages[0].id };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

/** Verify Meta's X-Hub-Signature-256 header (HMAC-SHA256 of the raw body with the app secret). */
export async function verifyMetaSignature(rawBody: string, header: string | undefined): Promise<boolean> {
  const secret = getWhatsAppCloudConfig().appSecret;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
  const given = header.slice("sha256=".length);
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/** Has the Cloud API got what it needs to send (token + phone number id), regardless of the reminders switch? */
export function canSendWhatsAppCloud(): boolean {
  const c = getWhatsAppCloudConfig();
  return !!c.accessToken && !!c.phoneNumberId;
}

/**
 * Send a free-form text reply from the inbox. WhatsApp only allows this within
 * 24 hours of the person's last message to us (the customer service window).
 */
export async function sendWhatsAppText(to: string, text: string, sender?: WhatsAppSender): Promise<TemplateSendResult> {
  const c = sender ? { ...getWhatsAppCloudConfig(), ...sender } : getWhatsAppCloudConfig();
  try {
    const res = await fetch(`https://graph.facebook.com/${c.apiVersion || "v22.0"}/${c.phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${c.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: { preview_url: false, body: text.slice(0, 4096) },
      }),
    });
    const data = await res.json().catch(() => ({})) as {
      messages?: { id: string }[];
      error?: { message?: string; code?: number };
    };
    if (!res.ok || !data.messages?.[0]?.id) {
      return { ok: false, error: `${data.error?.code ?? res.status}: ${data.error?.message ?? "Unknown error"}`.slice(0, 500) };
    }
    return { ok: true, messageId: data.messages[0].id };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

interface IncomingMedia {
  id?: string;
  mime_type?: string;
}

/** A readable one-line body for an incoming WhatsApp message of any type. */
export interface IncomingWhatsAppMessage {
  id?: string;
  from?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  image?: IncomingMedia & { caption?: string };
  video?: IncomingMedia & { caption?: string };
  document?: IncomingMedia & { filename?: string; caption?: string };
  audio?: IncomingMedia;
  location?: { name?: string; latitude?: number; longitude?: number };
  reaction?: { emoji?: string };
}

export function describeIncomingMessage(m: IncomingWhatsAppMessage): string {
  switch (m.type) {
    case "text": return String(m.text?.body ?? "");
    case "button": return String(m.button?.text ?? "[button]");
    case "interactive": return String(m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "[interactive reply]");
    case "image": return m.image?.caption ? `[image] ${m.image.caption}` : "[image]";
    case "video": return m.video?.caption ? `[video] ${m.video.caption}` : "[video]";
    case "document": return `[document] ${m.document?.filename ?? ""}${m.document?.caption ? ` ${m.document.caption}` : ""}`.trim();
    case "audio": return "[voice note]";
    case "sticker": return "[sticker]";
    case "location": return `[location] ${m.location?.name ?? ""} ${m.location?.latitude ?? ""},${m.location?.longitude ?? ""}`.trim();
    case "contacts": return "[contact card]";
    case "reaction": return `[reaction ${m.reaction?.emoji ?? ""}]`;
    default: return `[${m.type ?? "unknown"} message]`;
  }
}

interface GraphError {
  error?: {
    message?: string;
    code?: number;
    error_subcode?: number;
    error_user_title?: string;
    error_user_msg?: string;
    error_data?: { details?: string } | string;
  };
}

async function graph<T>(path: string, init?: { method?: string; body?: unknown }): Promise<{ ok: boolean; data: T & GraphError; status: number }> {
  const c = getWhatsAppCloudConfig();
  const res = await fetch(`https://graph.facebook.com/${c.apiVersion || "v22.0"}/${path}`, {
    method: init?.method ?? "GET",
    headers: {
      "Authorization": `Bearer ${c.accessToken}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({})) as T & GraphError;
  return { ok: res.ok && !data.error, data, status: res.status };
}

function graphError(r: { data: GraphError; status: number }): string {
  const e = r.data.error;
  const details = typeof e?.error_data === "string" ? e.error_data : e?.error_data?.details;
  const extra = [e?.error_subcode ? `subcode ${e.error_subcode}` : "", e?.error_user_title, e?.error_user_msg, details]
    .filter(Boolean).join(" | ");
  return `${e?.code ?? r.status}: ${e?.message ?? "Unknown error"}${extra ? ` (${extra})` : ""}`.slice(0, 800);
}

export interface PhoneNumberStatus {
  ok: boolean;
  error?: string;
  phoneNumberId?: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  nameStatus?: string;
  status?: string;
  platformType?: string;
  qualityRating?: string;
  businessAccountId?: string | null;
  webhooksSubscribed?: boolean | null;
  codeVerificationStatus?: string;
  accountMode?: string;
  health?: unknown;
  subscribedApps?: unknown;
}

/** Find the WhatsApp Business Account that owns our phone number, from the token's granted scopes. */
export async function findBusinessAccountId(): Promise<string | null> {
  const c = getWhatsAppCloudConfig();
  if (c.businessAccountId) return String(c.businessAccountId);
  const debug = await graph<{ data?: { granular_scopes?: { scope: string; target_ids?: string[] }[] } }>(
    `debug_token?input_token=${encodeURIComponent(c.accessToken)}`,
  );
  const ids = new Set<string>();
  for (const s of debug.data.data?.granular_scopes ?? []) {
    if (s.scope.startsWith("whatsapp_business")) s.target_ids?.forEach(id => ids.add(id));
  }
  for (const id of ids) {
    const nums = await graph<{ data?: { id: string }[] }>(`${id}/phone_numbers?fields=id`);
    if (nums.data.data?.some(n => n.id === c.phoneNumberId)) return id;
  }
  return null;
}

/** Current state of the business number in Meta (registration, display name review, webhook link). */
export async function getPhoneNumberStatus(): Promise<PhoneNumberStatus> {
  const c = getWhatsAppCloudConfig();
  if (!canSendWhatsAppCloud()) return { ok: false, error: "Access token or phone number ID is not set" };
  try {
    const r = await graph<{
      id?: string; display_phone_number?: string; verified_name?: string; name_status?: string;
      status?: string; platform_type?: string; quality_rating?: string;
      code_verification_status?: string; account_mode?: string; health_status?: unknown;
    }>(`${c.phoneNumberId}?fields=display_phone_number,verified_name,name_status,status,platform_type,quality_rating,code_verification_status,account_mode,health_status`);
    if (!r.ok) return { ok: false, error: graphError(r) };

    const businessAccountId = await findBusinessAccountId().catch(() => null);
    let webhooksSubscribed: boolean | null = null;
    let subscribedApps: unknown;
    if (businessAccountId) {
      const subs = await graph<{ data?: unknown[] }>(`${businessAccountId}/subscribed_apps`);
      webhooksSubscribed = subs.ok ? (subs.data.data?.length ?? 0) > 0 : null;
      subscribedApps = subs.ok ? subs.data.data : undefined;
    }
    return {
      ok: true,
      phoneNumberId: r.data.id,
      displayPhoneNumber: r.data.display_phone_number,
      verifiedName: r.data.verified_name,
      nameStatus: r.data.name_status,
      status: r.data.status,
      platformType: r.data.platform_type,
      qualityRating: r.data.quality_rating,
      codeVerificationStatus: r.data.code_verification_status,
      accountMode: r.data.account_mode,
      health: r.data.health_status,
      subscribedApps,
      businessAccountId,
      webhooksSubscribed,
    };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

/**
 * Register the number for the Cloud API (sets its two-step verification PIN)
 * and subscribe our app to its account's webhooks, so incoming messages and
 * delivery receipts reach /api/webhooks/whatsapp.
 */
export async function registerPhoneNumber(pin: string): Promise<{ ok: boolean; error?: string; subscribed?: boolean }> {
  const c = getWhatsAppCloudConfig();
  if (!canSendWhatsAppCloud()) return { ok: false, error: "Access token or phone number ID is not set" };
  try {
    const reg = await graph<{ success?: boolean }>(`${c.phoneNumberId}/register`, {
      method: "POST",
      body: { messaging_product: "whatsapp", pin },
    });
    if (!reg.ok) return { ok: false, error: graphError(reg) };

    const wabaId = await findBusinessAccountId().catch(() => null);
    if (!wabaId) return { ok: true, subscribed: false, error: "Registered, but could not find the WhatsApp account to subscribe webhooks" };
    const sub = await graph<{ success?: boolean }>(`${wabaId}/subscribed_apps`, { method: "POST" });
    if (!sub.ok) return { ok: true, subscribed: false, error: `Registered, but webhook subscription failed: ${graphError(sub)}` };
    return { ok: true, subscribed: true };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

/** Link Meta webhooks (incoming messages, delivery status) to this app for the business account. */
export async function subscribeWebhooks(): Promise<{ ok: boolean; error?: string }> {
  if (!canSendWhatsAppCloud()) return { ok: false, error: "Access token or phone number ID is not set" };
  try {
    const wabaId = await findBusinessAccountId().catch(() => null);
    if (!wabaId) return { ok: false, error: "Could not find the WhatsApp Business Account. Set NUXT_WHATSAPP_CLOUD_BUSINESS_ACCOUNT_ID." };
    const sub = await graph<{ success?: boolean }>(`${wabaId}/subscribed_apps`, { method: "POST" });
    if (!sub.ok) return { ok: false, error: graphError(sub) };
    return { ok: true };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

export interface BusinessProfileInput {
  about: string;
  description: string;
  email: string;
  websites: string[];
  address?: string;
  vertical?: string;
  /** Square JPG/PNG (at least 192px) for the profile photo. */
  photo?: { bytes: ArrayBuffer | Uint8Array; type: string };
}

/** Upload a file (photo, sample PDF) with Meta's Resumable Upload API and return its handle. */
async function uploadProfilePhoto(photo: { bytes: ArrayBuffer | Uint8Array; type: string }): Promise<{ ok: boolean; handle?: string; error?: string }> {
  const c = getWhatsAppCloudConfig();
  if (!c.appId) return { ok: false, error: "NUXT_WHATSAPP_CLOUD_APP_ID is not set" };
  const { bytes, type } = photo;
  const base = `https://graph.facebook.com/${c.apiVersion || "v22.0"}`;

  const start = await fetch(`${base}/${c.appId}/uploads?file_length=${bytes.byteLength}&file_type=${encodeURIComponent(type)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.accessToken}` },
  });
  const session = await start.json().catch(() => ({})) as { id?: string } & GraphError;
  if (!start.ok || !session.id) return { ok: false, error: graphError({ data: session, status: start.status }) };

  const up = await fetch(`${base}/${session.id}`, {
    method: "POST",
    headers: { Authorization: `OAuth ${c.accessToken}`, file_offset: "0" },
    body: bytes instanceof Uint8Array ? new Blob([bytes as BlobPart]) : bytes,
  });
  const done = await up.json().catch(() => ({})) as { h?: string } & GraphError;
  if (!up.ok || !done.h) return { ok: false, error: graphError({ data: done, status: up.status }) };
  return { ok: true, handle: done.h };
}

/** Set the WhatsApp Business profile (photo, about, description, contact details). */
export async function updateBusinessProfile(input: BusinessProfileInput): Promise<{ ok: boolean; error?: string; photo?: boolean }> {
  const c = getWhatsAppCloudConfig();
  if (!canSendWhatsAppCloud()) return { ok: false, error: "Access token or phone number ID is not set" };
  try {
    let handle: string | undefined;
    let photoError: string | undefined;
    if (input.photo) {
      const photo = await uploadProfilePhoto(input.photo);
      if (photo.ok) handle = photo.handle;
      else photoError = photo.error;
    }
    const body: Record<string, unknown> = {
      messaging_product: "whatsapp",
      about: input.about.slice(0, 139),
      description: input.description.slice(0, 512),
      email: input.email,
      websites: input.websites.slice(0, 2),
    };
    if (input.address) body.address = input.address.slice(0, 256);
    if (input.vertical) body.vertical = input.vertical;
    if (handle) body.profile_picture_handle = handle;
    const r = await graph<{ success?: boolean }>(`${c.phoneNumberId}/whatsapp_business_profile`, { method: "POST", body });
    if (!r.ok) return { ok: false, error: graphError(r) };
    return { ok: true, photo: !!handle, error: photoError ? `Profile saved, but the photo failed: ${photoError}` : undefined };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

/**
 * Make sure the Meta app sends WhatsApp webhooks (the "messages" field) to our
 * callback URL. Uses the app token (app id | app secret), so it works without
 * opening the Meta dashboard. Returns the app's WhatsApp subscription after.
 */
/** The Meta app's WhatsApp webhook subscription (callback URL and fields). */
export async function getAppWebhook(): Promise<{ ok: boolean; error?: string; subs?: { callback_url?: string; active?: boolean; fields?: string[] }[] }> {
  const c = getWhatsAppCloudConfig();
  if (!c.appId || !c.appSecret) return { ok: false, error: "App id or app secret is not set" };
  try {
    const r = await fetch(`https://graph.facebook.com/${c.apiVersion || "v22.0"}/${c.appId}/subscriptions?access_token=${encodeURIComponent(`${c.appId}|${c.appSecret}`)}`);
    const d = await r.json().catch(() => ({})) as { data?: { object: string; callback_url?: string; active?: boolean; fields?: { name: string }[] }[] } & GraphError;
    if (!r.ok || d.error) return { ok: false, error: graphError({ data: d, status: r.status }) };
    return { ok: true, subs: (d.data ?? []).filter(x => x.object === "whatsapp_business_account").map(x => ({ callback_url: x.callback_url, active: x.active, fields: x.fields?.map(f => f.name) })) };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

export async function ensureAppWebhook(callbackUrl: string): Promise<{ ok: boolean; error?: string; before?: unknown; after?: unknown }> {
  const c = getWhatsAppCloudConfig();
  if (!c.appId || !c.appSecret || !c.webhookVerifyToken) return { ok: false, error: "App id, app secret or webhook verify token is not set" };
  const base = `https://graph.facebook.com/${c.apiVersion || "v22.0"}/${c.appId}/subscriptions`;
  const appToken = `${c.appId}|${c.appSecret}`;
  const read = async () => {
    const r = await fetch(`${base}?access_token=${encodeURIComponent(appToken)}`);
    const d = await r.json().catch(() => ({})) as { data?: { object: string; callback_url?: string; active?: boolean; fields?: { name: string }[] }[] } & GraphError;
    return (d.data ?? []).filter(x => x.object === "whatsapp_business_account")
      .map(x => ({ callback_url: x.callback_url, active: x.active, fields: x.fields?.map(f => f.name) }));
  };
  try {
    const before = await read();
    const form = new URLSearchParams({
      object: "whatsapp_business_account",
      callback_url: callbackUrl,
      verify_token: c.webhookVerifyToken,
      fields: "messages",
      include_values: "true",
      access_token: appToken,
    });
    const r = await fetch(base, { method: "POST", body: form });
    const d = await r.json().catch(() => ({})) as { success?: boolean } & GraphError;
    if (!r.ok || d.error) return { ok: false, error: graphError({ data: d, status: r.status }), before };
    return { ok: true, before, after: await read() };
  }
  catch (err) {
    return { ok: false, error: String(err).slice(0, 500) };
  }
}

// ------------------------------------------------------------ templates (MemberBook's number)

/**
 * Templates on MemberBook's own WhatsApp account, with line breaks and bold.
 * Variables can't hold line breaks, so the layout lives in the template.
 *
 * fee_reminder_v2: {{1}} first name, {{2}} business, {{3}} emoji, {{4}} what
 * (e.g. "Monthly membership renewal"), {{5}} amount, {{6}} due ("Today",
 * "Tomorrow", "14 Nov", "28 Nov (overdue)"). URL button suffix = pay link token.
 *
 * payment_receipt_v2 (PDF header): {{1}} first name, {{2}} business,
 * {{3}} amount, {{4}} emoji, {{5}} what it was for.
 */
export const REMINDER_TEMPLATE_V2 = "fee_reminder_v2";
export const RECEIPT_TEMPLATE_NAME = "payment_receipt_v2";

export const REMINDER_V2_BODY = [
  "Hi {{1}} 👋",
  "",
  "This is a friendly fee reminder from *{{2}}*.",
  "",
  "{{3}} *{{4}}*",
  "💰 Amount: *{{5}}*",
  "📅 Due: *{{6}}*",
  "",
  "Tap *Pay now* below to pay instantly by UPI.",
  "",
  "_If you have already paid, please ignore this message._",
].join("\n");

const RECEIPT_V2_BODY = [
  "Hi {{1}} 🙏",
  "",
  "Thank you for your payment to *{{2}}*.",
  "",
  "✅ Paid: *{{3}}*",
  "{{4}} For: *{{5}}*",
  "",
  "Your receipt is attached. Please keep it for your records.",
].join("\n");

/** fee_reminder (v1, also on businesses' own numbers); see docs/whatsapp-cloud-api-setup.md. */
export const REMINDER_V1_BODY = "Hi {{1}}, this is a reminder from {{2}}. Your {{3}} is due {{4}}. Amount: {{5}}. Tap the button below to pay by UPI. Please ignore this if you have already paid.";

/** A template body with its {{n}} variables filled in, as the member sees it. */
export function fillTemplate(body: string, vars: string[]): string {
  return body.replace(/\{\{(\d+)\}\}/g, (_, n: string) => cleanVar(vars[Number(n) - 1] ?? ""));
}

/** Emoji for the business type, used in the v2 templates. */
export function businessEmoji(type: string | null | undefined) {
  return type === "gym" ? "🏋️" : type === "library" ? "📚" : type === "tuition" ? "🎓" : "🧾";
}

const cleanVar = (s: string) => s.replace(/[\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, 200) || "-";

/** All templates on MemberBook's account with their status. */
export async function listSharedTemplates(): Promise<{ ok: boolean; templates?: { name: string; status: string; language: string; id: string }[]; error?: string }> {
  const wabaId = await findBusinessAccountId().catch(() => null);
  if (!wabaId) return { ok: false, error: "Could not find the WhatsApp Business Account" };
  const r = await graph<{ data?: { name: string; status: string; language: string; id: string }[] }>(`${wabaId}/message_templates?fields=name,status,language,id&limit=100`);
  if (!r.ok) return { ok: false, error: graphError(r) };
  return { ok: true, templates: r.data.data ?? [] };
}

// Template statuses barely change, so each Worker isolate re-reads them at most every 10 minutes.
let statusCache: { at: number; map: Map<string, string> } | null = null;
export async function sharedTemplateStatus(name: string): Promise<string | null> {
  if (!statusCache || Date.now() - statusCache.at > 600000) {
    const list = await listSharedTemplates().catch(() => ({ ok: false as const }));
    if (!list.ok || !("templates" in list) || !list.templates) return statusCache?.map.get(name) ?? null;
    statusCache = { at: Date.now(), map: new Map(list.templates.map(t => [t.name, t.status])) };
  }
  return statusCache.map.get(name) ?? null;
}

/** Use the new reminder layout on MemberBook's number once Meta has approved it. */
export async function useReminderV2(): Promise<boolean> {
  return (await sharedTemplateStatus(REMINDER_TEMPLATE_V2)) === "APPROVED";
}

/** Send fee_reminder_v2 from MemberBook's number. */
export async function sendFeeReminderV2(to: string, body: [string, string, string, string, string, string], payToken: string): Promise<TemplateSendResult> {
  const c = getWhatsAppCloudConfig();
  const r = await graph<{ messages?: { id: string }[] }>(`${c.phoneNumberId}/messages`, {
    method: "POST",
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name: REMINDER_TEMPLATE_V2,
        language: { code: c.templateLanguage || "en" },
        components: [
          { type: "body", parameters: body.map(text => ({ type: "text", text: cleanVar(text) })) },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: payToken }] },
        ],
      },
    },
  }).catch(err => ({ ok: false, data: { error: { message: String(err) } } as GraphError, status: 0 }));
  const id = (r.data as { messages?: { id: string }[] }).messages?.[0]?.id;
  if (!r.ok || !id) return { ok: false, error: graphError(r).slice(0, 500) };
  return { ok: true, messageId: id };
}

/** Send the thank-you with the PDF receipt in its header. Meta downloads the PDF from `pdfUrl`. */
export async function sendReceiptTemplate(to: string, body: [string, string, string, string, string], pdfUrl: string, filename: string): Promise<TemplateSendResult> {
  const c = getWhatsAppCloudConfig();
  const r = await graph<{ messages?: { id: string }[] }>(`${c.phoneNumberId}/messages`, {
    method: "POST",
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name: RECEIPT_TEMPLATE_NAME,
        language: { code: c.templateLanguage || "en" },
        components: [
          { type: "header", parameters: [{ type: "document", document: { link: pdfUrl, filename } }] },
          { type: "body", parameters: body.map(text => ({ type: "text", text: cleanVar(text) })) },
        ],
      },
    },
  }).catch(err => ({ ok: false, data: { error: { message: String(err) } } as GraphError, status: 0 }));
  const id = (r.data as { messages?: { id: string }[] }).messages?.[0]?.id;
  if (!r.ok || !id) return { ok: false, error: graphError(r).slice(0, 500) };
  return { ok: true, messageId: id };
}

/** Status of the receipt template on MemberBook's WhatsApp account (null = not created). */
export async function getReceiptTemplateStatus(): Promise<{ ok: boolean; status?: string | null; error?: string }> {
  const list = await listSharedTemplates();
  if (!list.ok) return { ok: false, error: list.error };
  return { ok: true, status: list.templates?.find(t => t.name === RECEIPT_TEMPLATE_NAME)?.status ?? null };
}

/**
 * Create the v2 templates (reminder and receipt) on MemberBook's account if
 * they are missing. `samplePdf` is the example receipt Meta reviews.
 */
export async function ensureSharedTemplates(samplePdf: Uint8Array, appUrl: string): Promise<{ ok: boolean; results: Record<string, string>; error?: string }> {
  const c = getWhatsAppCloudConfig();
  const lang = c.templateLanguage || "en";
  const list = await listSharedTemplates();
  if (!list.ok) return { ok: false, results: {}, error: list.error };
  const have = new Map((list.templates ?? []).map(t => [t.name, t.status]));
  const wabaId = await findBusinessAccountId().catch(() => null);
  const results: Record<string, string> = {};

  if (have.has(REMINDER_TEMPLATE_V2)) results[REMINDER_TEMPLATE_V2] = have.get(REMINDER_TEMPLATE_V2)!;
  else {
    const r = await graph<{ id?: string; status?: string }>(`${wabaId}/message_templates`, {
      method: "POST",
      body: {
        name: REMINDER_TEMPLATE_V2,
        language: lang,
        category: "UTILITY",
        components: [
          { type: "BODY", text: REMINDER_V2_BODY, example: { body_text: [["Rahul", "Iron Temple Gym", "🏋️", "Monthly membership renewal", "₹1,500", "14 Nov"]] } },
          { type: "BUTTONS", buttons: [{ type: "URL", text: "Pay now", url: `${appUrl}/pay/{{1}}`, example: [`${appUrl}/pay/abc123`] }] },
        ],
      },
    });
    results[REMINDER_TEMPLATE_V2] = r.ok ? (r.data.status ?? "PENDING") : `error: ${graphError(r)}`;
  }

  if (have.has(RECEIPT_TEMPLATE_NAME)) results[RECEIPT_TEMPLATE_NAME] = have.get(RECEIPT_TEMPLATE_NAME)!;
  else {
    const upload = await uploadProfilePhoto({ bytes: samplePdf, type: "application/pdf" });
    if (!upload.ok || !upload.handle) results[RECEIPT_TEMPLATE_NAME] = `error: sample PDF upload failed: ${upload.error}`;
    else {
      const r = await graph<{ id?: string; status?: string }>(`${wabaId}/message_templates`, {
        method: "POST",
        body: {
          name: RECEIPT_TEMPLATE_NAME,
          language: lang,
          category: "UTILITY",
          components: [
            { type: "HEADER", format: "DOCUMENT", example: { header_handle: [upload.handle] } },
            { type: "BODY", text: RECEIPT_V2_BODY, example: { body_text: [["Rahul", "Iron Temple Gym", "₹1,500", "🏋️", "Monthly membership"]] } },
          ],
        },
      });
      results[RECEIPT_TEMPLATE_NAME] = r.ok ? (r.data.status ?? "PENDING") : `error: ${graphError(r)}`;
    }
  }
  statusCache = null;
  return { ok: !Object.values(results).some(v => v.startsWith("error")), results };
}

// ------------------------------------------------------------ member messages (part of automatic reminders)

/**
 * birthday_wish: {{1}} first name, {{2}} business, {{3}} business emoji.
 * member_miss_you: {{1}} first name, {{2}} business, {{3}} days since the last visit.
 * Meta treats both as MARKETING (they aren't about a transaction), so they cost
 * more per message than reminders; each counts toward the monthly allowance.
 * Nothing sends until Meta approves them (see memberMessageTemplateStatus).
 */
export const BIRTHDAY_TEMPLATE_NAME = "birthday_wish";
export const MISS_YOU_TEMPLATE_NAME = "member_miss_you";

const BIRTHDAY_BODY = [
  "Happy birthday {{1}} 🎂🎉",
  "",
  "Everyone at *{{2}}* wishes you a wonderful year ahead, full of health and happiness. {{3}}",
  "",
  "See you soon!",
].join("\n");

const MISS_YOU_BODY = [
  "Hi {{1}} 👋",
  "",
  "We haven't seen you at *{{2}}* for {{3}} days, and we miss you!",
  "",
  "Your membership is active, so just drop in any time. We'd love to see you back.",
].join("\n");

/** Send a body-only template (no buttons or header) from MemberBook's number. */
export async function sendSimpleTemplate(name: string, to: string, body: string[]): Promise<TemplateSendResult> {
  const c = getWhatsAppCloudConfig();
  const r = await graph<{ messages?: { id: string }[] }>(`${c.phoneNumberId}/messages`, {
    method: "POST",
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name,
        language: { code: c.templateLanguage || "en" },
        components: [{ type: "body", parameters: body.map(text => ({ type: "text", text: cleanVar(text) })) }],
      },
    },
  }).catch(err => ({ ok: false, data: { error: { message: String(err) } } as GraphError, status: 0 }));
  const id = (r.data as { messages?: { id: string }[] }).messages?.[0]?.id;
  if (!r.ok || !id) return { ok: false, error: graphError(r).slice(0, 500) };
  return { ok: true, messageId: id };
}

/**
 * Submit the birthday and miss-you templates to Meta if they are missing.
 * Only run with the founder's OK (META RULE): marketing templates can affect
 * the number's quality rating if members block them.
 */
export async function ensureMemberMessageTemplates(): Promise<{ ok: boolean; results: Record<string, string>; error?: string }> {
  const c = getWhatsAppCloudConfig();
  const lang = c.templateLanguage || "en";
  const list = await listSharedTemplates();
  if (!list.ok) return { ok: false, results: {}, error: list.error };
  const have = new Map((list.templates ?? []).map(t => [t.name, t.status]));
  const wabaId = await findBusinessAccountId().catch(() => null);
  const results: Record<string, string> = {};
  const defs = [
    { name: BIRTHDAY_TEMPLATE_NAME, text: BIRTHDAY_BODY, example: ["Rahul", "Iron Temple Gym", "🏋️"] },
    { name: MISS_YOU_TEMPLATE_NAME, text: MISS_YOU_BODY, example: ["Rahul", "Iron Temple Gym", "9"] },
  ];
  for (const d of defs) {
    if (have.has(d.name)) {
      results[d.name] = have.get(d.name)!;
      continue;
    }
    const r = await graph<{ id?: string; status?: string }>(`${wabaId}/message_templates`, {
      method: "POST",
      body: {
        name: d.name,
        language: lang,
        category: "MARKETING",
        components: [{ type: "BODY", text: d.text, example: { body_text: [d.example] } }],
      },
    });
    results[d.name] = r.ok ? (r.data.status ?? "PENDING") : `error: ${graphError(r)}`;
  }
  statusCache = null;
  return { ok: !Object.values(results).some(v => v.startsWith("error")), results };
}

// ------------------------------------------------------------ owner setup help

/**
 * owner_setup_help: sent to a new owner who ticked "contact me on WhatsApp for
 * setup help" and has not written to us yet (so the 24-hour window is closed).
 * {{1}} first name or "there", {{2}} business name, {{3}} one line on where
 * their setup stands. Their reply opens the chat, and the inbox AI takes over.
 */
export const OWNER_SETUP_HELP_TEMPLATE = "owner_setup_help";

export const OWNER_SETUP_HELP_BODY = [
  "Hi {{1}}, this is MemberBook support 👋",
  "",
  "Thanks for signing up *{{2}}*. {{3}}",
  "",
  "Reply to this message with any question, or send your list here (Excel, PDF or clear photos) and we will finish the setup for you.",
].join("\n");

/** Submit owner_setup_help to Meta if it is missing. */
export async function ensureOwnerSetupTemplate(): Promise<{ ok: boolean; results: Record<string, string>; error?: string }> {
  const c = getWhatsAppCloudConfig();
  const list = await listSharedTemplates();
  if (!list.ok) return { ok: false, results: {}, error: list.error };
  const existing = list.templates?.find(t => t.name === OWNER_SETUP_HELP_TEMPLATE);
  if (existing) return { ok: true, results: { [OWNER_SETUP_HELP_TEMPLATE]: existing.status } };
  const wabaId = await findBusinessAccountId().catch(() => null);
  const r = await graph<{ id?: string; status?: string; category?: string }>(`${wabaId}/message_templates`, {
    method: "POST",
    body: {
      name: OWNER_SETUP_HELP_TEMPLATE,
      language: c.templateLanguage || "en",
      category: "UTILITY",
      components: [{
        type: "BODY",
        text: OWNER_SETUP_HELP_BODY,
        example: { body_text: [["Rahul", "Iron Temple Gym", "We have added 30 members from your register photo, but it had no phone numbers or fee due dates, so reminders can't start yet."]] },
      }],
    },
  });
  statusCache = null;
  const status = r.ok ? `${r.data.status ?? "PENDING"}${r.data.category ? ` (${r.data.category})` : ""}` : `error: ${graphError(r)}`;
  return { ok: r.ok, results: { [OWNER_SETUP_HELP_TEMPLATE]: status } };
}

// ------------------------------------------------------------ owner plan notice

/**
 * owner_plan_notice: billing notice for an owner's own MemberBook plan (trial
 * ending, plan ran out and reminders are off). Only to owners who gave their
 * WhatsApp at sign-up and agreed to be contacted there (setup_help_consent_at).
 * {{1}} first name or "there", {{2}} business name, {{3}} one sentence on the plan.
 */
export const OWNER_PLAN_NOTICE_TEMPLATE = "owner_plan_notice";

export const OWNER_PLAN_NOTICE_BODY = [
  "Hi {{1}}, an update on your MemberBook plan for *{{2}}*.",
  "",
  "{{3}}",
  "",
  "Your plan page: https://memberbook.in/dashboard/billing",
  "Reply here if you have any question.",
].join("\n");

/** Submit owner_plan_notice to Meta if it is missing. */
export async function ensureOwnerPlanTemplate(): Promise<{ ok: boolean; results: Record<string, string>; error?: string }> {
  const c = getWhatsAppCloudConfig();
  const list = await listSharedTemplates();
  if (!list.ok) return { ok: false, results: {}, error: list.error };
  const existing = list.templates?.find(t => t.name === OWNER_PLAN_NOTICE_TEMPLATE);
  if (existing) return { ok: true, results: { [OWNER_PLAN_NOTICE_TEMPLATE]: existing.status } };
  const wabaId = await findBusinessAccountId().catch(() => null);
  const r = await graph<{ id?: string; status?: string; category?: string }>(`${wabaId}/message_templates`, {
    method: "POST",
    body: {
      name: OWNER_PLAN_NOTICE_TEMPLATE,
      language: c.templateLanguage || "en",
      category: "UTILITY",
      components: [{
        type: "BODY",
        text: OWNER_PLAN_NOTICE_BODY,
        example: { body_text: [["Rahul", "Iron Temple Gym", "Your free Autopilot trial ends on 13 December. To keep automatic fee reminders on after that, pay ₹199 a month by UPI on your plan page."]] },
      }],
    },
  });
  statusCache = null;
  const status = r.ok ? `${r.data.status ?? "PENDING"}${r.data.category ? ` (${r.data.category})` : ""}` : `error: ${graphError(r)}`;
  return { ok: r.ok, results: { [OWNER_PLAN_NOTICE_TEMPLATE]: status } };
}

/** Delete a template from MemberBook's account by name (all languages). */
export async function deleteSharedTemplate(name: string): Promise<{ ok: boolean; error?: string }> {
  const wabaId = await findBusinessAccountId().catch(() => null);
  if (!wabaId) return { ok: false, error: "Could not find the WhatsApp Business Account" };
  const r = await graph<{ success?: boolean }>(`${wabaId}/message_templates?name=${encodeURIComponent(name)}`, { method: "DELETE" });
  statusCache = null;
  return r.ok ? { ok: true } : { ok: false, error: graphError(r) };
}

export interface SavedWhatsAppMedia {
  mediaId: string;
  key: string; // blob key, empty when the download failed
  name: string;
  type: string;
  size: number;
}

const MEDIA_EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic",
  "application/pdf": "pdf", "text/csv": "csv", "text/plain": "txt",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "video/mp4": "mp4", "video/3gpp": "3gp",
};

/**
 * Save a photo/file/voice note someone sent us into blob storage so admins can
 * see it (e.g. register photos to load). Meta only gives a media id; its
 * download URL needs our token. Never throws: on failure the media id is kept
 * (valid ~30 days) with an empty key.
 */
export async function saveIncomingMedia(m: IncomingWhatsAppMessage, phone: string): Promise<SavedWhatsAppMedia | null> {
  const media = m.type === "image" ? m.image : m.type === "document" ? m.document : m.type === "video" ? m.video : m.type === "audio" ? m.audio : undefined;
  if (!media?.id) return null;
  const type = String(media.mime_type ?? "application/octet-stream").split(";")[0]!.trim();
  const ext = MEDIA_EXT[type] ?? "bin";
  const given = m.type === "document" ? m.document?.filename : undefined;
  const name = (given || `${m.type}-${(m.timestamp ?? String(Date.now())).slice(-6)}.${ext}`).slice(0, 120);
  const saved: SavedWhatsAppMedia = { mediaId: media.id, key: "", name, type, size: 0 };

  const c = getWhatsAppCloudConfig();
  if (!c.accessToken) return saved;
  try {
    const info = await $fetch<{ url?: string; file_size?: number }>(
      `https://graph.facebook.com/${c.apiVersion}/${encodeURIComponent(media.id)}`,
      { headers: { Authorization: `Bearer ${c.accessToken}` } },
    );
    if (!info.url) return saved;
    const res = await fetch(info.url, { headers: { Authorization: `Bearer ${c.accessToken}` } });
    if (!res.ok) return saved;
    const data = await res.arrayBuffer();
    if (data.byteLength > 25 * 1024 * 1024) return saved;
    const key = `whatsapp/${phone}/${m.id?.replace(/[^\w-]/g, "").slice(-40) ?? Date.now()}.${ext}`;
    await blob.put(key, new Blob([data], { type }), { contentType: type });
    return { ...saved, key, size: data.byteLength };
  }
  catch (err) {
    console.error("[whatsapp] media download failed", media.id, String(err).slice(0, 200));
    return saved;
  }
}

/** Quality rating (GREEN/YELLOW/RED) and messaging tier of our number, for the admin Home. One Graph call. */
export async function getNumberQuality(): Promise<{ quality: string | null; tier: string | null; status: string | null } | null> {
  const c = getWhatsAppCloudConfig();
  if (!canSendWhatsAppCloud()) return null;
  const r = await graph<{ quality_rating?: string; messaging_limit_tier?: string; status?: string }>(
    `${c.phoneNumberId}?fields=quality_rating,messaging_limit_tier,status`,
  );
  if (!r.ok) return null;
  return { quality: r.data.quality_rating ?? null, tier: r.data.messaging_limit_tier ?? null, status: r.data.status ?? null };
}
