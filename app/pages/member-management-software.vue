<template>
  <div>
    <!-- Hero -->
    <section class="px-4 pt-10 pb-12 bg-gradient-to-b from-primary-50 to-white">
      <div class="max-w-3xl mx-auto">
        <nav class="text-sm text-slate-600 mb-5" aria-label="Breadcrumb">
          <NuxtLink to="/" class="hover:text-primary-700">Home</NuxtLink>
          <span class="mx-2">/</span>
          <span class="text-slate-800">Member management software</span>
        </nav>
        <p class="text-sm font-semibold uppercase tracking-wide text-primary-700">For gyms, libraries and coaching centres in India</p>
        <h1 class="mt-2 text-3xl sm:text-5xl font-bold leading-tight text-slate-800">
          Member Management Software, Free and Set Up for You
        </h1>
        <p class="mt-4 text-lg leading-relaxed text-slate-700">
          MemberBook is member management software for small Indian businesses that run on monthly fees: gyms, fitness studios, self-study libraries, reading rooms and coaching or tuition classes. It keeps every member, plan, payment and due date in one place on your phone, and tells you each morning who has to pay.
        </p>
        <p class="mt-3 text-lg leading-relaxed text-slate-700">
          You don't have to type anything in. Send us a photo of your register or your Excel sheet, and we load every member for you, free.
        </p>
        <div class="mt-7 flex flex-col sm:flex-row gap-3">
          <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-accent w-full sm:w-auto" @click="trackCtaClick('mms_send_register')">Send us your register</a>
          <NuxtLink to="/register" class="btn btn-light w-full sm:w-auto" @click="trackCtaClick('mms_start_free')">Start free</NuxtLink>
        </div>
        <p class="mt-3 text-sm text-slate-600">Free forever, setup included. No card, no contract.</p>
      </div>
    </section>

    <!-- What it is -->
    <section class="px-4 py-12">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">What is member management software?</h2>
        <p class="mt-4 text-slate-700 leading-relaxed">
          Member management software (also called membership management software) replaces the paper member register. It stores each member's name, phone number, plan, joining date and fee due date, records every payment, and warns you before a membership runs out so you can collect the renewal.
        </p>
        <p class="mt-3 text-slate-700 leading-relaxed">
          Most tools you find for this term are built for large clubs, associations and churches in the US or Europe, priced in dollars and full of features a 100-member gym or a 60-seat library never uses. MemberBook is built for the Indian way of working: monthly fees in rupees, payment by UPI or cash, and reminders on WhatsApp, not email.
        </p>
      </div>
    </section>

    <!-- What it looks like -->
    <section class="section" style="background: var(--paper-2); padding: clamp(48px, 6vw, 88px) 0;">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="eyebrow">What it looks like</span>
            <h2 style="margin-top: 16px;">What member management software <em>looks like here.</em></h2>
          </div>
          <p>This is what you and your members see in MemberBook. Members need no app: the reminder comes on WhatsApp and they pay your UPI ID.</p>
        </div>
        <div style="margin-top: 40px;">
          <AppScreens kind="gym" />
        </div>
      </div>
    </section>

    <!-- Features -->
    <section class="px-4 py-12 bg-slate-50">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">What MemberBook does</h2>
        <div class="mt-6 grid gap-4 sm:grid-cols-2">
          <div v-for="f in features" :key="f.title" class="rounded-xl border border-slate-200 bg-white p-5">
            <h3 class="font-semibold text-slate-800">{{ f.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ f.text }}</p>
          </div>
        </div>
        <p class="mt-6 text-slate-700">
          See the full list on the <NuxtLink to="/features" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">features page</NuxtLink>.
        </p>
      </div>
    </section>

    <!-- By business type -->
    <section class="px-4 py-12">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">Member management for your kind of business</h2>
        <div class="mt-6 grid gap-4 md:grid-cols-3">
          <div v-for="b in businesses" :key="b.title" class="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
            <h3 class="text-lg font-semibold text-slate-800">{{ b.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-slate-600 flex-1">{{ b.text }}</p>
            <NuxtLink :to="b.to" class="mt-4 font-medium text-primary-700 underline underline-offset-2 hover:text-primary-800">{{ b.link }}</NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <!-- Setup -->
    <section class="px-4 py-12 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">How setup works</h2>
        <p class="mt-3 text-slate-700 leading-relaxed">Most owners give up on member software when they have to type 200 members in. So we do that part.</p>
        <ol class="mt-6 space-y-4">
          <li v-for="(step, i) in steps" :key="step" class="flex gap-4">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-700 text-sm font-bold text-white">{{ i + 1 }}</span>
            <p class="pt-1 text-slate-700 leading-relaxed">{{ step }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- Comparison -->
    <section class="px-4 py-12">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">Register, Excel or member management software?</h2>
        <p class="mt-3 text-slate-700 leading-relaxed">An honest comparison. A paper register works fine for 20 members. Past 50, the fees you forget to chase usually cost more than any software.</p>
        <div class="mt-6 space-y-3 sm:hidden">
          <div v-for="row in comparison" :key="row.label" class="rounded-xl border border-slate-200 bg-white p-4">
            <h3 class="font-semibold text-slate-800">{{ row.label }}</h3>
            <dl class="mt-2 space-y-1 text-sm">
              <div class="flex gap-2"><dt class="w-24 shrink-0 text-slate-600">Register</dt><dd class="text-slate-600">{{ row.paper }}</dd></div>
              <div class="flex gap-2"><dt class="w-24 shrink-0 text-slate-600">Excel</dt><dd class="text-slate-600">{{ row.excel }}</dd></div>
              <div class="flex gap-2"><dt class="w-24 shrink-0 font-semibold text-primary-800">MemberBook</dt><dd class="font-medium text-slate-800">{{ row.mb }}</dd></div>
            </dl>
          </div>
        </div>
        <div class="mt-6 hidden sm:block overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full min-w-[560px] text-sm">
            <thead class="bg-slate-50 text-left">
              <tr>
                <th class="p-3 font-semibold text-slate-700" />
                <th class="p-3 font-semibold text-slate-700">Paper register</th>
                <th class="p-3 font-semibold text-slate-700">Excel or Sheets</th>
                <th class="p-3 font-semibold text-primary-800">MemberBook</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in comparison" :key="row.label" class="border-t border-slate-200">
                <th scope="row" class="p-3 text-left font-medium text-slate-800">{{ row.label }}</th>
                <td class="p-3 text-slate-600">{{ row.paper }}</td>
                <td class="p-3 text-slate-600">{{ row.excel }}</td>
                <td class="p-3 text-slate-800">{{ row.mb }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-4 text-sm text-slate-600">
          More detail: <NuxtLink to="/guides/memberbook-vs-excel-register" class="text-primary-700 underline underline-offset-2">MemberBook vs an Excel register</NuxtLink>
          and <NuxtLink to="/guides/best-free-membership-software-india" class="text-primary-700 underline underline-offset-2">how to choose free membership software in India</NuxtLink>.
        </p>
      </div>
    </section>

    <!-- Choosing -->
    <section class="px-4 py-12 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">How to choose member management software</h2>
        <p class="mt-3 text-slate-700 leading-relaxed">Whichever tool you pick, check these before you sign up:</p>
        <ul class="mt-5 space-y-3">
          <li v-for="c in checklist" :key="c.title" class="flex gap-3">
            <span class="mt-1 h-5 w-5 shrink-0 rounded-full bg-primary-100 text-primary-800 text-xs font-bold flex items-center justify-center" aria-hidden="true">✓</span>
            <p class="text-slate-700 leading-relaxed"><strong class="text-slate-800">{{ c.title }}</strong> {{ c.text }}</p>
          </li>
        </ul>
        <p class="mt-5 text-sm text-slate-600">
          Comparing free and paid tools? Read <NuxtLink to="/guides/free-vs-paid-gym-software-india" class="text-primary-700 underline underline-offset-2">free vs paid gym software in India</NuxtLink>.
        </p>
      </div>
    </section>

    <!-- Pricing -->
    <section class="px-4 py-12">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">Pricing</h2>
        <p class="mt-3 text-slate-700 leading-relaxed">The member management part is free forever. Pay only if you want us to send your fee reminders for you.</p>
        <div class="mt-6 grid gap-4 md:grid-cols-3">
          <div v-for="plan in PLANS" :key="plan.key" class="rounded-xl border p-5" :class="plan.key === 'autopilot' ? 'border-primary-300 bg-primary-50/40' : 'border-slate-200 bg-white'">
            <h3 class="text-lg font-semibold text-slate-800">{{ plan.name }}</h3>
            <p class="mt-1 text-2xl font-bold text-slate-800">
              {{ plan.monthly ? planRupees(plan.monthly) : "₹0" }}<span class="text-sm font-medium text-slate-600"> a month</span>
            </p>
            <p class="mt-2 text-sm text-slate-600">{{ plan.tagline }}</p>
            <ul class="mt-4 space-y-1.5 text-sm text-slate-700">
              <li v-for="feat in plan.features.filter(x => !x.soon)" :key="feat.text">• {{ feat.text }}</li>
            </ul>
          </div>
        </div>
        <p class="mt-4 text-sm text-slate-600">Paid plans start with {{ PLAN_TRIAL_DAYS }} days free. Yearly billing costs 10 months.</p>
      </div>
    </section>

    <!-- Trust -->
    <section class="section" style="background: var(--paper); padding: clamp(48px, 6vw, 88px) 0;">
      <div class="wrap">
        <TrustPromise />
      </div>
    </section>

    <!-- FAQ -->
    <section class="px-4 py-12 bg-slate-50">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-2xl sm:text-3xl font-bold text-slate-800">Questions owners ask</h2>
        <div class="mt-6 space-y-6">
          <div v-for="faq in faqs" :key="faq.q">
            <h3 class="font-semibold text-slate-800 mb-1">{{ faq.q }}</h3>
            <p class="text-slate-600 leading-relaxed">{{ faq.a }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Cities -->
    <section class="px-4 py-12">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-2xl font-bold text-slate-800">Member management software in your city</h2>
        <div class="mt-6 grid gap-8 md:grid-cols-3">
          <div v-for="group in cityGroups" :key="group.kind">
            <h3 class="font-semibold text-slate-800 mb-3">{{ group.title }}</h3>
            <ul class="flex flex-wrap gap-2">
              <li v-for="p in group.pages" :key="p.slug">
                <NuxtLink :to="localPagePath(p)" class="inline-block rounded-full border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:border-primary-600 hover:text-primary-700">{{ p.city }}</NuxtLink>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- Tools and guides -->
    <section class="px-4 pb-12">
      <div class="max-w-4xl mx-auto grid gap-8 sm:grid-cols-2">
        <div>
          <h2 class="text-lg font-bold text-slate-800 mb-3">Free tools</h2>
          <ul class="space-y-2">
            <li v-for="t in tools" :key="t.to">
              <NuxtLink :to="t.to" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">{{ t.label }}</NuxtLink>
            </li>
          </ul>
        </div>
        <div>
          <h2 class="text-lg font-bold text-slate-800 mb-3">Guides</h2>
          <ul class="space-y-2">
            <li v-for="g in guides" :key="g.to">
              <NuxtLink :to="g.to" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">{{ g.label }}</NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="px-4 pb-14">
      <div class="max-w-3xl mx-auto rounded-2xl bg-primary-700 px-6 py-8 text-center text-white">
        <h2 class="text-2xl font-bold">Move your members off paper this week</h2>
        <p class="mt-2 text-primary-50">Send a photo of your register on WhatsApp. We load it, usually within a working day.</p>
        <div class="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-light w-full" @click="trackCtaClick('mms_send_register_bottom')">Send us your register</a>
          <NuxtLink to="/register" class="btn btn-light w-full" @click="trackCtaClick('mms_start_free_bottom')">Start free</NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { localPagePath, localPages } from "~/data/local-pages";

definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";
const pageUrl = `${appUrl}/member-management-software`;
const { trackCtaClick } = useAnalytics();

const features = [
  { title: "Every member in one list", text: "Name, phone, photo, plan, joining date and due date. Search any member in a second, on any phone or computer." },
  { title: "Plans and renewals", text: "Monthly, quarterly, half-yearly or yearly plans in rupees. Renew a member in two taps, with instalments and pausing when you need them." },
  { title: "Fees due, every morning", text: "One list of who is overdue and who is due this week, with the amount, so you know exactly whom to collect from." },
  { title: "WhatsApp reminders with a UPI link", text: "Send each member a reminder carrying a pay link to your own UPI ID. On Autopilot we send them for you." },
  { title: "Payments and receipts", text: "Record cash, UPI or bank payments. GST invoices and receipts are ready to share. Money goes straight to you, never through us." },
  { title: "Staff, seats and check-in", text: "Add staff with their own login, manage library seats on a seat map, and let members check themselves in with a QR code." },
];

const businesses = [
  { title: "Gyms and fitness studios", text: "Track memberships, renewals and personal training plans, and stop members slipping away after their plan ends.", to: "/gym", link: "Gym management software" },
  { title: "Self-study libraries", text: "Seats, shifts and monthly fees for libraries, reading rooms and abhyasikas, with a seat map that shows what's free.", to: "/library", link: "Library management software" },
  { title: "Coaching and tuition classes", text: "Students, batches and monthly or instalment fees, with polite fee reminders that go to parents on WhatsApp.", to: "/tuition", link: "Coaching fee management software" },
];

const steps = [
  "Send us photos of your register pages, or your Excel sheet, on WhatsApp or when you sign up.",
  "We load every member, plan, fee and due date into MemberBook for you, free, usually within a working day.",
  "Log in on your phone. Each morning you see who is due and who is overdue, and remind them on WhatsApp with a UPI pay link.",
];

const comparison = [
  { label: "Cost", paper: "₹100 a year", excel: "Free", mb: "Free (reminders on autopilot from ₹199 a month)" },
  { label: "Who is due today", paper: "Turn every page", excel: "Sort and filter yourself", mb: "Ready every morning" },
  { label: "Fee reminders", paper: "Call or type each one", excel: "Copy-paste each one", mb: "One tap, or sent for you" },
  { label: "Members pay by UPI", paper: "Share UPI ID by hand", excel: "Share UPI ID by hand", mb: "Pay link in every reminder" },
  { label: "Lost phone or book", paper: "Records gone", excel: "Depends on backup", mb: "Safe online, export to Excel any time" },
  { label: "Setup effort", paper: "None", excel: "Type it all in", mb: "We type it in for you" },
];

const checklist = [
  { title: "Rupees and UPI.", text: "Plans in INR, and members pay your UPI ID directly, not through a gateway that holds your money." },
  { title: "WhatsApp, not email.", text: "Your members read WhatsApp. Reminders by email or SMS are mostly ignored." },
  { title: "A daily due list.", text: "The single most useful screen: who owes you money today." },
  { title: "Someone loads your data.", text: "If you have to type 200 members yourself, you probably won't." },
  { title: "Works on your phone.", text: "No download or desktop install needed, and staff can have their own login." },
  { title: "You can leave.", text: "Export your member list to Excel any time, with no contract." },
];

const faqs = [
  { q: "What is the best member management software in India?", a: "It depends on your size. Large multi-branch chains with biometric gates need paid enterprise software. For a single gym, library or coaching class, the best tool is the one that tells you every morning who owes fees and makes reminding them easy. MemberBook does that for free, and sets itself up from your register." },
  { q: "Is MemberBook really free?", a: "Yes. Members, plans, payments, the fees due list, one-tap WhatsApp reminders and setup are free forever, with no card. Autopilot (₹199 a month) sends the reminders for you, and Pro (₹499 a month) adds your own website. Both start with 14 days free." },
  { q: "Is it membership management software or member management software?", a: "Both names mean the same thing: software that keeps your members, their plans and their fees, and reminds you about renewals. MemberBook covers both." },
  { q: "Can I import my existing members?", a: "Yes. Send us photos of your paper register, an Excel or Google Sheet, or even a typed list on WhatsApp. We load it for you. You can also add members yourself." },
  { q: "Do my members need to install an app?", a: "No. Members get a WhatsApp message and pay by UPI. The app is for you and your staff, in any phone or computer browser." },
  { q: "Is my members' data safe?", a: "Only you and the staff you add can see your members. We never share or sell phone numbers, and you can export everything to Excel any time." },
];

const cityGroups = [
  { kind: "gym", title: "Gyms" },
  { kind: "library", title: "Libraries" },
  { kind: "coaching", title: "Coaching centres" },
].map(g => ({ ...g, pages: localPages.filter(p => p.kind === g.kind) }));

const tools = [
  { to: "/tools/fee-reminder-message-generator", label: "Fee reminder message generator" },
  { to: "/tools/gym-membership-revenue-calculator", label: "Gym membership revenue calculator" },
  { to: "/tools/tuition-fee-receipt-generator", label: "Tuition fee receipt generator" },
  { to: "/tools/library-membership-fee-structure-planner", label: "Library fee structure planner" },
];

const guides = [
  { to: "/guides/automatic-whatsapp-fee-reminders", label: "Automatic WhatsApp fee reminders" },
  { to: "/guides/monthly-fee-register-format", label: "Monthly fee register format" },
  { to: "/guides/gym-membership-form-format", label: "Gym membership form format" },
  { to: "/guides/library-seat-management-software", label: "Library seat management software" },
];

const { setupHref } = useSupport();
const setupLink = computed(() => setupHref("Hi MemberBook team, I want you to set up my member register.\n\nBusiness name:\nType (gym / library / coaching):\nCity:\nNumber of members (approx):"));

const seoTitle = "Member Management Software India: Free, Set Up for You | MemberBook";
const seoDescription = "Free member management software for Indian gyms, libraries and coaching centres. Members, plans, fees due and WhatsApp reminders with UPI pay links. We load your register for you.";

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: pageUrl,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [{ rel: "canonical", href: pageUrl }],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "MemberBook",
        "url": pageUrl,
        "applicationCategory": "BusinessApplication",
        "applicationSubCategory": "Member Management Software",
        "operatingSystem": "Web Browser",
        "isAccessibleForFree": true,
        "inLanguage": "en-IN",
        "areaServed": { "@type": "Country", "name": "India" },
        "audience": { "@type": "BusinessAudience", "audienceType": "Gyms, self-study libraries, coaching and tuition centres" },
        "description": seoDescription,
        "featureList": features.map(f => f.title),
        "offers": PLANS.map(p => ({
          "@type": "Offer",
          "name": p.name,
          "price": String(p.monthly / 100),
          "priceCurrency": "INR",
          "description": p.tagline,
        })),
        "publisher": { "@type": "Organization", "name": "MemberBook", "url": appUrl },
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faqs.map(f => ({
          "@type": "Question",
          "name": f.q,
          "acceptedAnswer": { "@type": "Answer", "text": f.a },
        })),
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": appUrl },
          { "@type": "ListItem", "position": 2, "name": "Member Management Software", "item": pageUrl },
        ],
      }),
    },
  ],
});
</script>
