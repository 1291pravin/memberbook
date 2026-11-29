<template>
  <div>
    <section class="px-4 pt-8 pb-8 sm:pt-12 bg-gradient-to-b from-primary-50 to-white">
      <div class="max-w-5xl mx-auto">
        <nav class="text-sm text-slate-600 mb-4" aria-label="Breadcrumb">
          <NuxtLink to="/" class="hover:text-primary-700">Home</NuxtLink>
          <span class="mx-2">/</span>
          <NuxtLink to="/tools" class="hover:text-primary-700">Free tools</NuxtLink>
          <span class="mx-2">/</span>
          <span class="text-slate-800">Fee reminder message generator</span>
        </nav>
        <h1 class="text-3xl sm:text-4xl font-bold leading-tight text-slate-800">Fee reminder message generator for WhatsApp</h1>
        <p class="mt-3 text-lg leading-relaxed text-slate-700 max-w-3xl">
          Polite fees due messages in English, Hindi, Hinglish or Marathi, for gyms, libraries and coaching classes. Fill in the name and amount, then copy or send on WhatsApp. Free, no sign-up.
        </p>
      </div>
    </section>

    <!-- Tool -->
    <section class="px-4 pb-10">
      <!-- Phone order: options, preview, details, CTA. Desktop: options + details left, preview + CTA right. -->
      <div class="max-w-5xl mx-auto grid gap-6 lg:grid-cols-2 lg:items-start">
        <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-5 lg:col-start-1 lg:row-start-1">
          <fieldset>
            <legend class="text-sm font-semibold text-slate-700 mb-2">Your business</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="k in kindOptions"
                :key="k.value"
                type="button"
                :aria-pressed="form.kind === k.value"
                :class="chip(form.kind === k.value)"
                @click="setKind(k.value)"
              >
                {{ k.label }}
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend class="text-sm font-semibold text-slate-700 mb-2">Which reminder</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="s in stageOptions"
                :key="s.value"
                type="button"
                :aria-pressed="form.stage === s.value"
                :class="chip(form.stage === s.value)"
                @click="form.stage = s.value"
              >
                {{ s.label }}
              </button>
            </div>
            <p class="mt-2 text-sm text-slate-600">Best sent: {{ currentStage.when.toLowerCase() }}.</p>
          </fieldset>

          <fieldset>
            <legend class="text-sm font-semibold text-slate-700 mb-2">Language</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="l in langOptions"
                :key="l.value"
                type="button"
                :aria-pressed="form.lang === l.value"
                :class="chip(form.lang === l.value)"
                @click="form.lang = l.value"
              >
                {{ l.label }}
              </button>
            </div>
          </fieldset>
        </div>

        <div class="space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-20">
          <div class="rounded-2xl bg-[#e7ded4] p-4 sm:p-5">
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-700 mb-3">Preview</p>
            <div class="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-4 py-3 shadow-sm">
              <p class="whitespace-pre-line text-[15px] leading-relaxed text-slate-800" :lang="htmlLang">{{ message }}</p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
              @click="copyMessage"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
              {{ copied ? "Copied" : "Copy" }}
            </button>
            <a
              :href="whatsappUrl"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center justify-center gap-2 rounded-full bg-[#1fa855] px-4 py-3 text-sm font-semibold text-white hover:bg-[#178a45] focus:outline-none focus:ring-2 focus:ring-green-600"
              @click="onSend"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4.9 2.9.8 3.4.7.6-.1 1.7-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4C2.7 15.7 2.2 13.9 2.2 12 2.2 6.6 6.6 2.2 12 2.2S21.8 6.6 21.8 12 17.4 21.8 12 21.8zM12 .2C5.5.2.2 5.5.2 12c0 2.1.5 4.1 1.6 5.9L.1 23.9l6.1-1.6c1.7.9 3.7 1.4 5.7 1.4 6.5 0 11.8-5.3 11.8-11.8S18.5.2 12 .2z" /></svg>
              Send on WhatsApp
            </a>
          </div>
          <p class="text-sm text-slate-600">
            Nothing you type leaves your phone. "Send on WhatsApp" opens WhatsApp with this message filled in{{ validPhone ? ` for +91 ${form.phone}` : "; pick the chat there" }}.
          </p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-5 lg:col-start-1 lg:row-start-2">
          <h2 class="mb-4 text-base font-semibold text-slate-800">Fill in your details</h2>
          <label v-if="form.kind === 'coaching'" class="flex items-center gap-3 text-sm text-slate-700">
            <input v-model="form.toParent" type="checkbox" class="h-5 w-5 rounded border-slate-300 text-primary-600 focus:ring-primary-500">
            Send to the parent, not the student
          </label>

          <div class="grid gap-4 sm:grid-cols-2">
            <AppInput id="frg-business" v-model="form.business" label="Business name" :placeholder="sampleBusiness[form.kind]" />
            <AppInput id="frg-name" v-model="form.name" :label="form.kind === 'coaching' && form.toParent ? 'Student name' : 'Member name'" placeholder="Rahul" />
            <AppInput id="frg-amount" v-model="form.amount" label="Fee amount (₹)" type="number" :placeholder="sampleAmount[form.kind]" />
            <AppInput id="frg-due" v-model="form.dueISO" label="Due date" type="date" />
            <AppInput id="frg-upi" v-model="form.upi" label="Your UPI ID (optional)" placeholder="yourname@okaxis" />
            <AppInput id="frg-phone" v-model="form.phone" label="Their WhatsApp number (optional)" type="tel" placeholder="98765 43210" />
          </div>
        </div>

        <!-- Conversion: the tool does one message, MemberBook does all of them -->
        <div class="lg:col-start-2">
          <div class="rounded-2xl bg-primary-700 p-5 text-white">
            <p class="text-lg font-bold leading-snug">Sending this to 50 people every month?</p>
            <p class="mt-2 text-primary-50 leading-relaxed">
              MemberBook sends the right reminder to everyone who is due, every morning, each with a one-tap UPI pay link to your own UPI ID. You just see who paid.
            </p>
            <div class="mt-4 flex flex-col sm:flex-row gap-3">
              <NuxtLink to="/register" class="sm:flex-1" @click="track('tool_signup')">
                <AppButton size="lg" class="w-full bg-white !text-primary-800 hover:bg-primary-50">Start free</AppButton>
              </NuxtLink>
              <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="sm:flex-1" @click="track('tool_send_register')">
                <AppButton size="lg" variant="secondary" class="w-full">Send us your register</AppButton>
              </a>
            </div>
            <p class="mt-3 text-sm text-primary-50">Free app and free setup. Automatic reminders: 14 days free, then ₹199 a month.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- When to send -->
    <section class="px-4 py-12 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl font-bold text-slate-800">When to send each fee reminder</h2>
        <p class="mt-3 text-slate-700 leading-relaxed">
          One message is easy to ignore. A short, polite series gets most fees paid without an awkward phone call. This is the schedule MemberBook uses:
        </p>
        <ol class="mt-6 space-y-4">
          <li v-for="(s, i) in stageOptions" :key="s.value" class="flex gap-4">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-700 text-sm font-bold text-white">{{ i + 1 }}</span>
            <div class="pt-1">
              <p class="font-semibold text-slate-800">{{ s.label }}</p>
              <p class="text-slate-600">{{ s.when }}. {{ stageAdvice[s.value] }}</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <!-- Samples, server-rendered so they can be read and found without using the tool -->
    <section class="px-4 py-12">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl font-bold text-slate-800">Fee reminder message samples</h2>
        <p class="mt-3 text-slate-700 leading-relaxed">Copy any of these and change the words in brackets, or use the generator above to fill them in for you.</p>
        <div v-for="block in samples" :key="block.stage" class="mt-8">
          <h3 class="text-lg font-semibold text-slate-800">{{ block.heading }}</h3>
          <div class="mt-3 grid gap-3 sm:grid-cols-2">
            <div v-for="s in block.items" :key="s.lang" class="rounded-xl border border-slate-200 bg-white p-4">
              <p class="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">{{ s.label }}</p>
              <p class="whitespace-pre-line text-sm leading-relaxed text-slate-800" :lang="s.htmlLang">{{ s.text }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="px-4 py-12 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl font-bold text-slate-800 mb-6">Questions owners ask</h2>
        <div class="space-y-6">
          <div v-for="faq in faqs" :key="faq.q">
            <h3 class="font-semibold text-slate-800 mb-1">{{ faq.q }}</h3>
            <p class="text-slate-600 leading-relaxed">{{ faq.a }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="px-4 py-12">
      <div class="max-w-3xl mx-auto rounded-2xl bg-primary-700 px-6 py-8 text-center text-white">
        <h2 class="text-2xl font-bold">Stop typing reminders one by one</h2>
        <p class="mt-2 text-primary-50">Send us a photo of your register. We load every member and due date, free, and MemberBook reminds them for you.</p>
        <div class="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <NuxtLink to="/register" @click="track('tool_signup_bottom')">
            <AppButton size="lg" class="w-full bg-white !text-primary-800 hover:bg-primary-50">Start free</AppButton>
          </NuxtLink>
          <NuxtLink to="/guides/automatic-whatsapp-fee-reminders">
            <AppButton size="lg" variant="secondary" class="w-full">How automatic reminders work</AppButton>
          </NuxtLink>
        </div>
      </div>
      <div class="max-w-3xl mx-auto mt-10">
        <h2 class="text-lg font-bold text-slate-800 mb-3">More free templates</h2>
        <ul class="space-y-2">
          <li><NuxtLink to="/guides/gym-fee-reminder-message" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">Gym fee reminder messages</NuxtLink></li>
          <li><NuxtLink to="/guides/tuition-fee-reminder-message" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">Tuition fee reminder messages for parents</NuxtLink></li>
          <li><NuxtLink to="/guides/fee-reminder-message-templates" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">Fee reminders in Tamil, Bengali and more</NuxtLink></li>
          <li><NuxtLink to="/tools/tuition-fee-receipt-generator" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">Free fee receipt generator</NuxtLink></li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  buildReminder, kindOptions, langOptions, sampleAmount, sampleBusiness, stageOptions,
  type ReminderKind, type ReminderLang, type ReminderStage,
} from "~/data/fee-reminder-generator";

definePageMeta({ layout: "default" });

const form = reactive({
  kind: "gym" as ReminderKind,
  stage: "before" as ReminderStage,
  lang: "en" as ReminderLang,
  business: "",
  name: "",
  amount: "",
  dueISO: "",
  upi: "",
  phone: "",
  toParent: true,
});

// Business type from the link (?for=library), so guides and city pages can deep-link.
const route = useRoute();
const forParam = String(route.query.for || "");
if (kindOptions.some(k => k.value === forParam)) form.kind = forParam as ReminderKind;

function setKind(k: ReminderKind) {
  form.kind = k;
}

// Until the owner picks a date, the sample date follows the reminder: 3 days ahead
// for "before", 3 days ago for "overdue", and so on. Browser only, so the server
// and client render the same placeholder first.
const STAGE_OFFSET: Record<ReminderStage, number> = { before: 3, today: 0, overdue: -3, final: -7, thanks: 0 };
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const effectiveDue = computed(() => {
  if (form.dueISO || !mounted.value) return form.dueISO;
  const d = new Date(Date.now() + STAGE_OFFSET[form.stage] * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
});

const currentStage = computed(() => stageOptions.find(s => s.value === form.stage)!);
const htmlLang = computed(() => ({ en: "en", hinglish: "en", hi: "hi", mr: "mr" })[form.lang]);

const message = computed(() => buildReminder({
  ...form,
  dueISO: effectiveDue.value,
  amount: form.amount || sampleAmount[form.kind],
  name: form.name || (form.lang === "hi" || form.lang === "mr" ? "राहुल" : "Rahul"),
}));

const digits = computed(() => form.phone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""));
const validPhone = computed(() => /^[6-9]\d{9}$/.test(digits.value));
const whatsappUrl = computed(() => `https://wa.me/${validPhone.value ? `91${digits.value}` : ""}?text=${encodeURIComponent(message.value)}`);

const { trackEvent } = useAnalytics();
const track = (label: string) => trackEvent("primary_cta_click", { event_category: "Funnel", cta_label: label, tool: "fee_reminder_generator" });
const toolParams = () => ({ tool: "fee_reminder_generator", business_type: form.kind, stage: form.stage, language: form.lang });

const copied = ref(false);
async function copyMessage() {
  try {
    await navigator.clipboard.writeText(message.value);
  }
  catch {
    const el = document.createElement("textarea");
    el.value = message.value;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
  }
  copied.value = true;
  setTimeout(() => (copied.value = false), 2000);
  trackEvent("tool_use", { ...toolParams(), action: "copy" });
}
function onSend() {
  trackEvent("tool_use", { ...toolParams(), action: "whatsapp" });
}

const chip = (active: boolean) => [
  "rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500",
  active ? "border-primary-700 bg-primary-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-primary-600",
];

const { setupHref } = useSupport();
const setupLink = computed(() => setupHref("Hi MemberBook team, I want fee reminders to go out automatically. Please set up my register.\n\nBusiness name:\nNumber of members (approx):"));

const stageAdvice: Record<ReminderStage, string> = {
  before: "Friendly, no pressure. Most people pay here if the message carries the amount and a way to pay.",
  today: "A short nudge on the day. Mention what continues when they pay, such as their seat or membership.",
  overdue: "Still polite. Always add \"ignore if already paid\" so people who paid in cash are not upset.",
  final: "Firm but kind. Give a clear deadline and say what happens next. Send it once.",
  thanks: "Confirms the payment and builds trust. People who get a thank-you tend to pay on time next month.",
};

// Server-rendered samples with placeholders (other business type, so they read as generic).
const SAMPLE_HEADINGS: Record<ReminderStage, string> = {
  before: "Fees due message (before the due date)",
  today: "Fee due today message",
  overdue: "Please pay the fees: overdue reminder",
  final: "Final fee reminder message",
  thanks: "Fee received: thank-you message",
};
const SAMPLE_LANGS: { lang: ReminderLang; label: string; htmlLang: string }[] = [
  { lang: "en", label: "English", htmlLang: "en" },
  { lang: "hi", label: "Hindi", htmlLang: "hi" },
];
const samples = stageOptions.map(s => ({
  stage: s.value,
  heading: SAMPLE_HEADINGS[s.value],
  items: SAMPLE_LANGS.map(l => ({
    ...l,
    text: buildReminder({ kind: "other", stage: s.value, lang: l.lang, business: l.lang === "en" ? "[Business]" : "[व्यवसाय]", name: "", amount: "", dueISO: "", upi: l.lang === "en" ? "[UPI ID]" : "[UPI ID]", toParent: false }),
  })),
}));

const faqs = [
  { q: "How do I write a fees due message?", a: "Keep it to three lines: greet the person by name, give the amount and the due date, and add a way to pay, such as your UPI ID. End with your business name. Short messages with the exact amount get paid more often than long ones." },
  { q: "How do I ask for fees politely?", a: "Send the first reminder before the due date, not after, and thank them in advance. After the due date, add \"If you have already paid, please ignore this message\" so nobody feels accused. Save firm wording for the final reminder." },
  { q: "How do I write a fee reminder in Hindi?", a: "Pick हिंदी in the generator. A simple version: नमस्ते {नाम} जी, आपकी फीस ₹{राशि} {तारीख} को देय है। UPI से भुगतान करें: {UPI ID}। धन्यवाद! Hinglish (Hindi in English letters) also works well on WhatsApp." },
  { q: "Can I write a fee reminder in Marathi for my abhyasika or class?", a: "Yes. Pick मराठी. The library version talks about the abhyasika seat, and the coaching version about class fees." },
  { q: "How do I send a tuition fee reminder to parents?", a: "Pick Coaching / tuition and tick \"Send to the parent\". The message then says \"Dear Parent\" and names the student, for example \"Rahul's tuition fee of ₹2,000 is due on 5 December\"." },
  { q: "Do you save the names or numbers I type?", a: "No. The message is made in your browser and nothing is sent to our servers. \"Send on WhatsApp\" simply opens WhatsApp with the text filled in." },
  { q: "Can these reminders go out automatically?", a: "Yes, with MemberBook. It knows each member's due date and every morning sends the right reminder on WhatsApp, with a one-tap UPI pay link to your own UPI ID. The app and setup are free; automatic reminders are 14 days free, then ₹199 a month for up to 500 reminders." },
];

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";
const PAGE_URL = `${appUrl}/tools/fee-reminder-message-generator`;
const TITLE = "Fee Reminder Message Generator: Hindi, English, Marathi (Free)";
const DESCRIPTION = "Free fees due message generator for WhatsApp. Polite fee reminders for gyms, libraries and coaching classes in English, Hindi, Hinglish and Marathi. Copy or send in one tap.";

useSeoMeta({
  title: TITLE,
  description: DESCRIPTION,
  ogTitle: TITLE,
  ogDescription: DESCRIPTION,
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: PAGE_URL,
  ogType: "website",
  twitterCard: "summary_large_image",
});

useHead({
  link: [{ rel: "canonical", href: PAGE_URL }],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Fee Reminder Message Generator",
        "description": DESCRIPTION,
        "url": PAGE_URL,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web Browser",
        "inLanguage": ["en-IN", "hi-IN", "mr-IN"],
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "INR" },
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faqs.map(f => ({ "@type": "Question", "name": f.q, "acceptedAnswer": { "@type": "Answer", "text": f.a } })),
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": appUrl },
          { "@type": "ListItem", "position": 2, "name": "Free tools", "item": `${appUrl}/tools` },
          { "@type": "ListItem", "position": 3, "name": "Fee reminder message generator", "item": PAGE_URL },
        ],
      }),
    },
  ],
});
</script>
