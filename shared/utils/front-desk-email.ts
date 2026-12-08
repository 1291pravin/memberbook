/**
 * The "we built your WhatsApp assistant" cold email for a coaching centre or library whose
 * front desk bot passed the verifier. Same look as the cold email in server/utils/outreach.ts
 * (cream background, white card, logo, signature, unsubscribe footer), plus the bot's real
 * verified answers drawn as WhatsApp bubbles in HTML (no image, so nothing is blocked).
 */

export interface FrontDeskEmailInput {
  appUrl: string;
  lead: { id: number; businessName: string; contactName?: string | null; token: string };
  bot: { code: string; businessName: string; businessType: string; city?: string | null; waLink: string };
  samples: { q: string; a: string }[];
  /** The one follow-up, about a week after the first email: shorter, one sample answer. */
  followUp?: boolean;
}

const FONT = "font-family:'Plus Jakarta Sans',-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
const INK = "#13232B";
const TEAL = "#0F766E";
const MUTED = "#475569";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function frontDeskEmail({ appUrl, lead, bot, samples, followUp = false }: FrontDeskEmailInput) {
  const isLibrary = bot.businessType === "library";
  const people = isLibrary ? "students" : "students and parents";
  const first = (lead.contactName || "").trim().split(/\s+/)[0];
  const greeting = first ? `Hi ${first},` : `Hello ${bot.businessName} team,`;
  const demoUrl = `${appUrl}/try/${bot.code}?utm_source=email&utm_medium=cold-email&utm_campaign=front-desk-${bot.businessType}&utm_content=${followUp ? "follow-up" : "demo"}&mb_lead=${lead.id}`;
  const unsubscribeUrl = `${appUrl}/unsubscribe/${lead.token}`;
  const chat = samples.slice(0, followUp ? 1 : 3);

  const subject = followUp
    ? `Your WhatsApp assistant for ${bot.businessName} is still ready`
    : `We built a WhatsApp assistant for ${bot.businessName}`;
  const preheader = followUp
    ? `One tap to try it. It answers ${people} from your website, day and night.`
    : `It answers ${people} on WhatsApp from your website, in Hindi, English or Hinglish. Try it in one tap.`;
  const intro = followUp
    ? `Last week we wrote about the WhatsApp assistant we set up for ${bot.businessName}. It's still ready for you to try. It answers ${people} from your website, day and night, in Hindi, English or Hinglish. One real answer from our tests:`
    : `We read ${bot.businessName}'s website and set up a WhatsApp assistant that answers enquiries from ${people}, day and night, in Hindi, English or Hinglish. These are real answers it gave in our tests:`;
  const tryIt = `Try it yourself: tap the button and ask what a ${isLibrary ? "student" : "parent"} would ask.`;
  const how = followUp ? [
    "It only says what your website says, and hands anything else to your team.",
  ] : [
    "It only says what your website says. It never makes up a fee or a promise.",
    "If it doesn't know, it says your team will reply, and saves the enquiry for you.",
    "Send us your latest fees and timings and it answers those too.",
  ];
  const closing = followUp
    ? "This is our last email about it. If you'd like it for your centre, just reply."
    : "It's free to try. If you'd like it for your centre, just reply to this email.";
  const footer = `You're getting this because ${bot.businessName}'s email is listed publicly. Don't want emails from MemberBook? Unsubscribe: ${unsubscribeUrl}`;

  const text = [
    greeting, "",
    intro, "",
    ...chat.flatMap((s) => [`Student: ${s.q}`, `Assistant: ${s.a}`, ""]),
    tryIt,
    `Try it on WhatsApp: ${bot.waLink}`,
    `Your demo page: ${demoUrl}`, "",
    ...how.map((h) => `- ${h}`), "",
    closing, "",
    "Team MemberBook", "memberbook.in · WhatsApp +91 91378 49812", "",
    "--", footer, "MemberBook, Panvel, Maharashtra, India",
  ].join("\n");

  const para = (t: string, extra = "") => `<p style="margin:0 0 16px;${FONT};font-size:16px;line-height:1.6;color:${INK}${extra}">${esc(t)}</p>`;
  const bubble = (t: string, mine: boolean) => `<tr><td align="${mine ? "right" : "left"}" style="padding:4px 0"><table role="presentation" cellpadding="0" cellspacing="0" style="max-width:82%"><tr><td style="background:${mine ? "#D9FDD3" : "#FFFFFF"};border-radius:12px;padding:9px 12px;${FONT};font-size:14px;line-height:1.45;color:${INK};box-shadow:0 1px 0 rgba(0,0,0,.08)">${esc(t)}</td></tr></table></td></tr>`;
  const chatHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;border-radius:14px;overflow:hidden;border:1px solid #E7E4DC">
<tr><td style="background:#075E54;padding:11px 14px;${FONT};font-size:15px;font-weight:700;color:#FFFFFF">${esc(bot.businessName)}<br><span style="font-size:12px;font-weight:400;color:#D1F2EB">AI assistant &middot; replies instantly</span></td></tr>
<tr><td style="background:#EFEAE2;padding:10px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${chat.map((s) => bubble(s.q, true) + bubble(s.a, false)).join("")}</table></td></tr></table>`;
  const howRows = how.map((h) => `<tr><td width="28" valign="top" style="padding:5px 0;${FONT};font-size:15px;line-height:1.5;color:${TEAL};font-weight:700">&#10003;</td><td style="padding:5px 0;${FONT};font-size:15px;line-height:1.5;color:${INK}">${esc(h)}</td></tr>`).join("");

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F2EC">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F2EC"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:16px;border:1px solid #E7E4DC">
<tr><td style="padding:24px 28px 8px"><a href="${esc(demoUrl)}"><img src="${appUrl}/logo.png" width="150" height="36" alt="MemberBook" style="display:block;border:0;width:150px;height:auto"></a></td></tr>
<tr><td style="padding:16px 28px 4px">
${para(greeting)}
${para(intro)}
${chatHtml}
${para(tryIt)}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 12px"><tr><td style="border-radius:10px;background:#15803D"><a href="${esc(bot.waLink)}" style="display:inline-block;padding:13px 22px;${FONT};font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px">Try it on WhatsApp</a></td></tr></table>
<p style="margin:0 0 22px;${FONT};font-size:15px;line-height:1.6"><a href="${esc(demoUrl)}" style="color:${TEAL};font-weight:700;text-decoration:underline">See your demo page &rarr;</a></p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;background:#F0FAF8;border-radius:12px;width:100%"><tr><td style="padding:10px 16px"><table role="presentation" cellpadding="0" cellspacing="0">${howRows}</table></td></tr></table>
${para(closing)}
<p style="margin:0 0 4px;${FONT};font-size:16px;line-height:1.6;color:${INK}">Team MemberBook</p>
<p style="margin:0 0 24px;${FONT};font-size:14px;line-height:1.6"><a href="${appUrl}/?utm_source=email&amp;utm_medium=cold-email&amp;utm_campaign=front-desk-${esc(bot.businessType)}&amp;mb_lead=${lead.id}" style="color:${TEAL};text-decoration:none">memberbook.in</a> &middot; <span style="color:${MUTED}">WhatsApp +91 91378 49812</span></p>
</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:16px 28px;${FONT};font-size:12px;line-height:1.6;color:${MUTED};text-align:center">
You're getting this because ${esc(bot.businessName)}'s email is listed publicly.<br><a href="${esc(unsubscribeUrl)}" style="color:${MUTED}">Unsubscribe</a> &middot; MemberBook, Panvel, Maharashtra, India
</td></tr></table>
</td></tr></table></body></html>`;
  return { subject, text, html, unsubscribeUrl, demoUrl };
}
