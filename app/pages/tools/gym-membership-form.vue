<template>
  <div>
    <section class="px-4 pt-8 pb-8 sm:pt-12 bg-gradient-to-b from-primary-50 to-white">
      <div class="max-w-6xl mx-auto">
        <nav class="text-sm text-slate-600 mb-4" aria-label="Breadcrumb">
          <NuxtLink to="/" class="hover:text-primary-700">Home</NuxtLink>
          <span class="mx-2">/</span>
          <NuxtLink to="/tools" class="hover:text-primary-700">Free tools</NuxtLink>
          <span class="mx-2">/</span>
          <span class="text-slate-800">Gym membership form maker</span>
        </nav>
        <h1 class="text-3xl sm:text-4xl font-bold leading-tight text-slate-800">Gym membership form maker: free PDF and Word</h1>
        <p class="mt-3 text-lg leading-relaxed text-slate-700 max-w-3xl">
          Add your gym's name, logo, plans and rules, change any field or add your own questions, and download a ready one-page admission form to print. English, or English with Hindi.
          Or let new members fill it on their phone. Free, no sign-up.
        </p>
      </div>
    </section>

    <section class="px-4 pb-10">
      <div class="max-w-6xl mx-auto grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
        <!-- Settings -->
        <div class="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-6">
          <fieldset class="space-y-3">
            <legend class="text-base font-bold text-slate-800 mb-1">1. Your gym</legend>
            <label class="block">
              <span class="text-sm font-semibold text-slate-700">Gym name</span>
              <input v-model="s.businessName" type="text" maxlength="60" placeholder="e.g. FitZone Gym" :class="inputClass">
            </label>
            <label class="block">
              <span class="text-sm font-semibold text-slate-700">Address <span class="font-normal text-slate-600">(optional)</span></span>
              <input v-model="s.address" type="text" maxlength="120" placeholder="Shop 4, MG Road, Pune" :class="inputClass">
            </label>
            <label class="block">
              <span class="text-sm font-semibold text-slate-700">Phone <span class="font-normal text-slate-600">(optional)</span></span>
              <input v-model="s.phone" type="tel" maxlength="30" placeholder="98765 43210" :class="inputClass">
            </label>
            <div>
              <span class="text-sm font-semibold text-slate-700">Logo <span class="font-normal text-slate-600">(optional)</span></span>
              <div class="mt-1 flex items-center gap-3">
                <img v-if="s.logo" :src="s.logo" alt="Your logo" class="h-12 w-12 rounded-lg border border-slate-200 object-contain">
                <label class="cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  {{ s.logo ? 'Change logo' : 'Add logo' }}
                  <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" @change="onLogo">
                </label>
                <button v-if="s.logo" type="button" class="text-sm font-semibold text-slate-600 hover:text-slate-800" @click="s.logo = null">Remove</button>
              </div>
            </div>
          </fieldset>

          <fieldset class="space-y-3">
            <legend class="text-base font-bold text-slate-800 mb-1">2. Plans and fees</legend>
            <div v-for="(p, i) in s.plans" :key="i" class="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <input v-model="p.name" type="text" maxlength="30" placeholder="Plan name" aria-label="Plan name" :class="[inputClass, 'mt-0 min-w-0 basis-full sm:basis-0 sm:flex-1']">
              <div class="relative min-w-0 flex-1 sm:w-24 sm:flex-none">
                <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-600">₹</span>
                <input v-model="p.fee" type="text" inputmode="numeric" maxlength="7" placeholder="Fee" aria-label="Fee in rupees" :class="[inputClass, 'mt-0 pl-6']" @input="p.fee = p.fee.replace(/[^\d]/g, '')">
              </div>
              <select v-model.number="p.months" aria-label="Plan length" :class="[selectClass, 'mt-0 min-w-0 flex-1 px-2 sm:w-28 sm:flex-none']">
                <option v-for="m in [1, 2, 3, 6, 12]" :key="m" :value="m">{{ m }} {{ m === 1 ? 'month' : 'months' }}</option>
              </select>
              <button type="button" class="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Remove plan" @click="s.plans.splice(i, 1)">
                <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <button v-if="s.plans.length < 6" type="button" class="text-sm font-semibold text-primary-700 hover:underline" @click="s.plans.push({ name: '', fee: '', months: 1 })">+ Add a plan</button>
            <label class="block">
              <span class="text-sm font-semibold text-slate-700">Admission fee <span class="font-normal text-slate-600">(optional)</span></span>
              <div class="relative mt-1 w-40">
                <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-600">₹</span>
                <input v-model="s.admissionFee" type="text" inputmode="numeric" maxlength="6" placeholder="500" :class="[inputClass, 'mt-0 pl-6']" @input="s.admissionFee = s.admissionFee.replace(/[^\d]/g, '')">
              </div>
            </label>
            <p class="text-sm text-slate-600">Leave the fees blank to write them in by hand.</p>
          </fieldset>

          <fieldset>
            <legend class="text-base font-bold text-slate-800 mb-2">3. What's on the form</legend>
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label v-for="o in sectionOptions" :key="o.key" class="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50">
                <input v-model="s[o.key]" type="checkbox" class="h-4 w-4 accent-primary-600">
                {{ o.label }}
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend class="text-base font-bold text-slate-800 mb-2">4. Language</legend>
            <div class="flex flex-wrap gap-2">
              <button type="button" :aria-pressed="!s.hindi" :class="chip(!s.hindi)" @click="s.hindi = false">English</button>
              <button type="button" :aria-pressed="s.hindi" :class="chip(s.hindi)" @click="s.hindi = true">English + हिंदी</button>
            </div>
          </fieldset>

          <fieldset>
            <legend class="text-base font-bold text-slate-800 mb-2">5. Edit the form</legend>
            <FormCustomFields v-model:title="s.title" v-model:hidden="s.hidden" v-model:questions="s.questions" :hindi="s.hindi" />
          </fieldset>

          <fieldset>
            <legend class="text-base font-bold text-slate-800 mb-1">6. Gym rules</legend>
            <p class="text-sm text-slate-600 mb-2">One rule per line. Up to 10 fit on the page.</p>
            <textarea v-model="s.rules" rows="7" maxlength="1200" :class="[inputClass, 'leading-relaxed']" />
            <button type="button" class="mt-1 text-sm font-semibold text-primary-700 hover:underline" @click="s.rules = DEFAULT_GYM_RULES">Reset to sample rules</button>
          </fieldset>
        </div>

        <!-- Preview + downloads -->
        <div class="min-w-0 space-y-4 lg:sticky lg:top-20">
          <div class="rounded-2xl border border-slate-200 bg-slate-100 p-3 sm:p-4">
            <div ref="frame" class="mf-frame overflow-hidden rounded-md bg-white shadow-md" :style="{ height: `${1123 * scale}px` }">
              <div class="mf-scale" :style="{ transform: `scale(${scale})`, transformOrigin: 'top left', width: '794px' }">
                <div ref="sheet">
                  <MembershipFormSheet :settings="s" />
                </div>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button type="button" class="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-3 text-base font-bold text-white hover:bg-primary-700 disabled:opacity-60" :disabled="busy !== ''" @click="pdf">
              <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" /></svg>
              {{ busy === 'pdf' ? 'Making your PDF…' : 'Download PDF' }}
            </button>
            <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60" :disabled="busy !== ''" @click="word">
              {{ busy === 'word' ? 'Making…' : 'Download Word' }}
            </button>
            <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50" @click="print">
              Print
            </button>
          </div>
          <p v-if="error" class="rounded-xl bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>

          <!-- Online form: the signup hook -->
          <div class="rounded-2xl border-2 border-primary-600 bg-primary-50 p-4 sm:p-5">
            <p class="text-xs font-bold uppercase tracking-wide text-primary-700">Skip the paper</p>
            <h2 class="mt-1 text-xl font-bold text-slate-800">Let members fill this form on their phone</h2>
            <ul class="mt-3 space-y-1.5 text-sm text-slate-700">
              <li class="flex gap-2"><span class="text-primary-700" aria-hidden="true">✓</span>Share one link or put a QR code at your desk</li>
              <li class="flex gap-2"><span class="text-primary-700" aria-hidden="true">✓</span>Every filled form lands in your member list, with plan and due date</li>
              <li class="flex gap-2"><span class="text-primary-700" aria-hidden="true">✓</span>Fee reminders go out on WhatsApp when the plan ends</li>
            </ul>
            <button type="button" class="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-primary-600 px-4 py-3 text-base font-bold text-white hover:bg-primary-700" @click="useOnline">
              Use this form online, free
            </button>
            <p class="mt-2 text-center text-sm text-slate-600">Your gym name, plans and rules come with you.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Content for readers and search -->
    <section class="px-4 py-12 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl font-bold text-slate-800">What goes on a gym membership form</h2>
        <p class="mt-3 text-slate-700 leading-relaxed">
          A gym membership (admission) form collects the member's name, date of birth, mobile number and address, the plan they chose with its start date and fee,
          a short health declaration, an emergency contact, and their signature agreeing to the gym rules. This maker puts all of that on one A4 page.
        </p>
        <ul class="mt-4 space-y-2 text-slate-700">
          <li><strong class="text-slate-800">Personal details:</strong> name, date of birth, gender, WhatsApp number, email and address, with a box for a photo.</li>
          <li><strong class="text-slate-800">Membership:</strong> your plans with their fees, start and end date, admission fee and the member's fitness goal.</li>
          <li><strong class="text-slate-800">Health declaration:</strong> heart problems, blood pressure, diabetes, asthma, injuries, recent surgery, pregnancy and regular medicine.</li>
          <li><strong class="text-slate-800">Emergency contact:</strong> name, relation and phone.</li>
          <li><strong class="text-slate-800">Rules and consent:</strong> your gym rules, consent to WhatsApp fee reminders, signature and date.</li>
          <li><strong class="text-slate-800">Office use:</strong> receipt number, amount paid, payment mode and staff signature.</li>
        </ul>
        <p class="mt-4 text-slate-700">
          Want a blank one instead? Get the ready <NuxtLink to="/guides/gym-membership-form-format" class="font-semibold text-primary-700 underline underline-offset-2">gym membership form format</NuxtLink> as a PDF or Word file.
        </p>

        <h2 class="mt-12 text-2xl font-bold text-slate-800">Questions gym owners ask</h2>
        <div class="mt-6 space-y-6">
          <div v-for="f in faqs" :key="f.q">
            <h3 class="font-semibold text-slate-800">{{ f.q }}</h3>
            <p class="mt-1 text-slate-600 leading-relaxed">{{ f.a }}</p>
          </div>
        </div>

        <div class="mt-12 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <NuxtLink to="/tools/fee-reminder-message-generator" class="font-semibold text-primary-700 hover:underline">Fee reminder message generator</NuxtLink>
          <NuxtLink to="/tools/whatsapp-gym-renewal-reminder" class="font-semibold text-primary-700 hover:underline">Gym renewal reminder</NuxtLink>
          <NuxtLink to="/gym" class="font-semibold text-primary-700 hover:underline">Free gym software</NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { MembershipFormSettings } from "~~/shared/utils/membership-form";
import { DEFAULT_GYM_RULES, FORM_DRAFT_STORAGE_KEY, defaultFormSettings } from "~~/shared/utils/membership-form";

definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";
const pageUrl = `${appUrl}/tools/gym-membership-form`;

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder-slate-500 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20";
const selectClass = inputClass.replace("w-full ", "");
const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${on ? "border-primary-600 bg-primary-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"}`;

const sectionOptions: { key: "photo" | "goals" | "health" | "emergency" | "officeUse"; label: string }[] = [
  { key: "photo", label: "Photo box" },
  { key: "goals", label: "Fitness goal" },
  { key: "health", label: "Health declaration" },
  { key: "emergency", label: "Emergency contact" },
  { key: "officeUse", label: "Office use strip" },
];

const s = reactive<MembershipFormSettings>(defaultFormSettings());

// Remember the owner's form in this browser, so a return visit or a signup picks it up.
onMounted(() => {
  try {
    const saved = localStorage.getItem(FORM_DRAFT_STORAGE_KEY);
    if (saved) Object.assign(s, { ...defaultFormSettings(), ...JSON.parse(saved).settings });
  }
  catch {
    // storage blocked or old data
  }
  measure();
  window.addEventListener("resize", measure);
});
onBeforeUnmount(() => window.removeEventListener("resize", measure));

let saveTimer: ReturnType<typeof setTimeout> | undefined;
watch(s, () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveDraft(false), 400);
}, { deep: true });

function saveDraft(wantsOnline: boolean) {
  try {
    const prev = JSON.parse(localStorage.getItem(FORM_DRAFT_STORAGE_KEY) || "{}");
    localStorage.setItem(FORM_DRAFT_STORAGE_KEY, JSON.stringify({ settings: s, wantsOnline: wantsOnline || !!prev.wantsOnline, savedAt: new Date().toISOString() }));
  }
  catch {
    // full or blocked: the form still works, it just isn't remembered
  }
}

// Preview scale: the sheet is a fixed 794px A4 page, shrunk to fit the column.
const frame = ref<HTMLElement | null>(null);
const sheet = ref<HTMLElement | null>(null);
const scale = ref(0.45);
function measure() {
  const w = frame.value?.clientWidth;
  if (w) scale.value = Math.min(1, w / 794);
}

async function onLogo(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const max = 240;
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
    s.logo = c.toDataURL("image/png");
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

const busy = ref<"" | "pdf" | "word">("");
const error = ref("");

async function pdf() {
  if (!sheet.value) return;
  busy.value = "pdf";
  error.value = "";
  try {
    const el = sheet.value.firstElementChild as HTMLElement;
    await downloadFormPdf(el, s);
    trackFormToolEvent("pdf");
    trackEvent("membership_form_download", { format: "pdf", hindi: s.hindi });
  }
  catch {
    error.value = "Couldn't make the PDF in this browser. Try Print and choose \"Save as PDF\", or download the Word file.";
  }
  finally {
    busy.value = "";
  }
}

async function word() {
  busy.value = "word";
  error.value = "";
  try {
    await downloadFormDocx(s);
    trackFormToolEvent("word");
    trackEvent("membership_form_download", { format: "word", hindi: s.hindi });
  }
  catch {
    error.value = "Couldn't make the Word file. Please try again.";
  }
  finally {
    busy.value = "";
  }
}

function print() {
  trackFormToolEvent("print");
  window.print();
}

const { loggedIn } = useUserSession();
const { trackEvent } = useAnalytics();
function useOnline() {
  saveDraft(true);
  trackFormToolEvent("use_online");
  trackEvent("membership_form_use_online", {});
  if (loggedIn.value) navigateTo("/dashboard/joining-form");
  else navigateTo("/register?redirect=/dashboard/joining-form");
}

const faqs = [
  { q: "Is this gym membership form free?", a: "Yes. Make as many forms as you like and download them as PDF or Word. No sign-up, no watermark on your gym's details. A small line at the bottom says the form was made on memberbook.in." },
  { q: "Can I get the form in Hindi?", a: "Yes. Pick English + हिंदी and every label shows in both languages, so members can fill it in whichever they read better. Your rules print exactly as you type them." },
  { q: "What is the difference between the PDF and the Word file?", a: "The PDF prints exactly as the preview. The Word file has the same sections, and you can change any wording in Microsoft Word, Google Docs or WPS Office before printing." },
  { q: "Should a gym form have a health declaration?", a: "It's strongly advised. It makes members think about their health before training and tells trainers what to watch for. It does not replace a doctor's advice, so ask members with a ticked condition for a doctor's note." },
  { q: "Can members fill the form online instead of on paper?", a: "Yes. Tap \"Use this form online\" and sign up free. You get a link and a QR code; members fill the form on their phone, and each one lands in MemberBook for you to approve, with their plan and due date, so fee reminders go out on time." },
  { q: "How do I keep paper forms safe?", a: "Forms hold phone numbers, addresses and health details, so keep them in a locked drawer and only for as long as you need them. With the online form, the details stay in your MemberBook account and only you and your staff can see them." },
];

const title = "Gym Membership Form: Free Maker (PDF & Word, Hindi)";
const description = "Make your gym membership form free: add your gym name, logo, plans and rules, download PDF or Word in English or Hindi, or let members fill it online.";
useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: pageUrl,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: title,
  twitterDescription: description,
  twitterImage: `${appUrl}/og-image.png`,
});
useHead({
  link: [{ rel: "canonical", href: pageUrl }],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Gym Membership Form Maker",
        "description": description,
        "url": pageUrl,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web Browser",
        "inLanguage": ["en", "hi"],
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "INR" },
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": appUrl },
          { "@type": "ListItem", "position": 2, "name": "Free Tools", "item": `${appUrl}/tools` },
          { "@type": "ListItem", "position": 3, "name": "Gym Membership Form Maker", "item": pageUrl },
        ],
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
  ],
});
</script>

<style>
/* Print only the form, full size, on one A4 page. */
@media print {
  @page { size: A4; margin: 0; }
  body * { visibility: hidden; }
  .mf-sheet, .mf-sheet * { visibility: visible; }
  .mf-frame, .mf-scale { transform: none !important; height: auto !important; overflow: visible !important; box-shadow: none !important; }
  .mf-sheet { position: fixed; left: 0; top: 0; }
}
</style>
