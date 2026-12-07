import { eq } from "drizzle-orm";

interface StatusUpdate {
  id: string;
  status: "sent" | "delivered" | "read" | "failed";
  errors?: { code?: number; title?: string; message?: string }[];
}

interface WebhookValue {
  metadata?: { phone_number_id?: string; display_phone_number?: string };
  // message_template_status_update
  event?: string;
  message_template_name?: string;
  contacts?: { wa_id?: string; profile?: { name?: string } }[];
  messages?: IncomingWhatsAppMessage[];
  statuses?: StatusUpdate[];
}

const RANK: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 4 };

// Meta WhatsApp Cloud API webhook:
// - delivery updates for reminders and inbox replies we sent
// - incoming messages, saved to the admin inbox with an email alert
export default defineEventHandler(async (event) => {
  const raw = (await readRawBody(event, "utf8")) ?? "";
  if (!(await verifyMetaSignature(raw, getHeader(event, "x-hub-signature-256")))) {
    throw createError({ statusCode: 401, statusMessage: "Invalid signature" });
  }

  let payload: { entry?: { id?: string; changes?: { field?: string; value?: WebhookValue }[] }[] };
  try {
    payload = JSON.parse(raw);
  }
  catch {
    return { ok: true };
  }

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};

      // Businesses that connected their own WhatsApp (embedded signup): their
      // reminder template's review result, and MemberBook being removed.
      if (change.field === "message_template_status_update" && entry.id && value.message_template_name && value.event) {
        await updateOwnTemplateStatus(entry.id, value.message_template_name, value.event);
        continue;
      }
      if (change.field === "account_update") console.log("[wa-webhook] account_update", JSON.stringify(value).slice(0, 1000));
      if (change.field === "account_update" && entry.id && value.event === "PARTNER_REMOVED") {
        await markOwnAccountRemoved(entry.id);
        continue;
      }

      // Messages to a business's own number are theirs, not for MemberBook's
      // admin inbox. (Delivery ticks below still update their reminders.)
      const toOwnBusinessNumber = await isOwnBusinessNumber(value.metadata?.phone_number_id);
      console.log("[wa-webhook]", JSON.stringify({ entry: entry.id, field: change.field, phoneId: value.metadata?.phone_number_id, own: toOwnBusinessNumber, cfgId: getWhatsAppCloudConfig().phoneNumberId, messages: value.messages?.length ?? 0, statuses: value.statuses?.length ?? 0 }));

      for (const m of toOwnBusinessNumber ? [] : value.messages ?? []) {
        if (!m.id || !m.from) continue;
        const phone = String(m.from).replace(/\D/g, "");
        const contact = value.contacts?.find(c => c.wa_id === m.from) ?? value.contacts?.[0];
        const name = contact?.profile?.name?.slice(0, 100) ?? null;
        const body = describeIncomingMessage(m).slice(0, 4000);
        const createdAt = m.timestamp ? new Date(Number(m.timestamp) * 1000).toISOString() : new Date().toISOString();
        // Meta retries webhooks, so the unique wa_message_id makes this idempotent.
        const inserted = await db.insert(schema.whatsappMessages)
          .values({ waMessageId: m.id, direction: "in", phone, contactName: name, type: String(m.type ?? "unknown"), body, status: "received", createdAt })
          .onConflictDoNothing()
          .returning({ id: schema.whatsappMessages.id });
        if (!inserted.length) continue;
        // Photos and files (e.g. a register to load): keep a copy we can open.
        const media = await saveIncomingMedia(m, phone);
        if (media) {
          await db.update(schema.whatsappMessages)
            .set({ media: JSON.stringify(media) })
            .where(eq(schema.whatsappMessages.id, inserted[0]!.id));
        }
        if (m.type === "reaction") continue;

        // A business's WhatsApp front desk (server/utils/front-desk-bot.ts): the
        // message carries a bot's code, or this contact is already talking to one.
        const frontDesk = await routeToFrontDesk(phone, body, createdAt);
        if (frontDesk) {
          answerFrontDeskSoon(event, frontDesk, phone, name);
          pushInBackground(event, {
            title: `Front desk ${frontDesk.businessName}: ${name || `+${phone}`}`,
            body,
            url: `/admin/inbox?phone=${phone}`,
            tag: `wa-${phone}`,
          });
          continue;
        }

        // A member answering a fee reminder: tell the business's owner (server/utils/owner-reminders.ts).
        emailOwnerAboutReminderReplySoon(event, phone, body, createdAt, inserted[0]!.id);

        // AI auto-reply (server/utils/inbox-agent.ts). Clear money disputes and
        // complaints skip the AI and go to the admin; anything the AI may not
        // answer (switched off, handed over, admin talking to them) emails the
        // admin as before.
        await linkChatFromHelpButton(phone, body);
        const conv = await getConversation(phone);
        const blocked = (await isAutoReplyOn()) ? blockedReason(conv, await chatTimes(phone)) : "auto-reply is off";
        if (!blocked) {
          const sensitive = sensitiveReason(body);
          if (sensitive) await handOff(event, phone, { reason: sensitive, by: "system", holdingReply: HOLDING_REPLY });
          else wakeInboxAgent(event, `message from +${phone}`);
        }
        else {
          await sendInboxAlert(event, { phone, name, body });
        }

        // Alert on the admin's phone (inbox added to the home screen).
        pushInBackground(event, {
          title: `WhatsApp: ${name || `+${phone}`}${blocked ? "" : " (AI replying)"}`,
          body,
          url: `/admin/inbox?phone=${phone}`,
          tag: `wa-${phone}`,
        });
      }

      for (const s of value.statuses ?? []) {
        if (!s.id || !RANK[s.status]) continue;
        const err = s.errors?.[0];
        const errorText = s.status === "failed" ? `${err?.code ?? ""} ${err?.title ?? err?.message ?? ""}`.trim().slice(0, 500) : null;

        const [log] = await db.select({ id: schema.reminderLogs.id, status: schema.reminderLogs.status })
          .from(schema.reminderLogs)
          .where(eq(schema.reminderLogs.providerMessageId, s.id))
          .limit(1);
        // Webhooks can arrive out of order; never move a status backwards.
        if (log && (RANK[log.status] ?? 0) < RANK[s.status]!) {
          await db.update(schema.reminderLogs)
            .set({ status: s.status, error: errorText })
            .where(eq(schema.reminderLogs.id, log.id));
        }

        const [msg] = await db.select({ id: schema.whatsappMessages.id, status: schema.whatsappMessages.status })
          .from(schema.whatsappMessages)
          .where(eq(schema.whatsappMessages.waMessageId, s.id))
          .limit(1);
        if (msg && (RANK[msg.status] ?? 0) < RANK[s.status]!) {
          await db.update(schema.whatsappMessages)
            .set({ status: s.status, error: errorText })
            .where(eq(schema.whatsappMessages.id, msg.id));
        }
      }
    }
  }
  return { ok: true };
});
