<template>
  <div>
    <!-- Hero -->
    <section class="py-16 px-4 text-center bg-gradient-to-b from-primary-50 to-white">
      <div class="max-w-3xl mx-auto">
        <h1 class="text-4xl font-bold text-slate-800 sm:text-5xl">
          Gym Management Software,
          <span class="text-primary-600">Set Up for You</span>
        </h1>
        <p class="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">
          Send us photos of your gym register or your Excel sheet. We load every member, plan and due date into MemberBook for free, and set up WhatsApp renewal reminders so fees come in on time.
        </p>
        <div class="mt-8 flex flex-wrap gap-3 justify-center">
          <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-accent">Send us your register</a>
          <NuxtLink to="/register" class="btn btn-light">Set it up myself</NuxtLink>
        </div>
      </div>
    </section>

    <!-- What it looks like -->
    <section class="section" style="background: var(--paper-2); padding: clamp(48px, 6vw, 88px) 0;">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="eyebrow">What it looks like</span>
            <h2 style="margin-top: 16px;">See who owes you. <em>Remind. Get paid.</em></h2>
          </div>
          <p>This is what you and your members see. Members need no app: the reminder comes on WhatsApp and they pay your UPI ID.</p>
        </div>
        <div style="margin-top: 40px;">
          <AppScreens kind="gym" />
        </div>
      </div>
    </section>

    <!-- Problems We Solve -->
    <section class="py-16 px-4 bg-slate-50">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Tired of managing your gym manually?</h2>
        <div class="grid md:grid-cols-2 gap-4">
          <div v-for="problem in problems" :key="problem.title" class="bg-red-50 rounded-xl p-6 border border-red-100">
            <h3 class="font-semibold text-slate-800 mb-2">❌ {{ problem.title }}</h3>
            <p class="text-sm text-slate-600">{{ problem.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Features for Gyms -->
    <section class="py-16 px-4">
      <div class="max-w-5xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Everything your gym needs</h2>
        <div class="grid md:grid-cols-2 gap-4">
          <div v-for="feature in gymFeatures" :key="feature.title" class="flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-5">
            <div class="w-10 h-10 bg-primary-50 border border-primary-100 rounded-xl flex items-center justify-center shrink-0 text-xl">
              {{ feature.emoji }}
            </div>
            <div>
              <h3 class="font-semibold text-slate-800 mb-1">{{ feature.title }}</h3>
              <p class="text-sm text-slate-600">{{ feature.description }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Use Cases -->
    <section class="py-16 px-4 bg-primary-50">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-4">Perfect for all types of fitness businesses</h2>
        <p class="text-center text-slate-600 mb-12">Whether you run a small gym or a large fitness center, MemberBook scales with you.</p>
        <div class="grid md:grid-cols-4 gap-6">
          <div v-for="type in gymTypes" :key="type.name" class="bg-white rounded-xl p-6 text-center">
            <div class="text-4xl mb-3">{{ type.emoji }}</div>
            <h3 class="font-semibold text-slate-800">{{ type.name }}</h3>
          </div>
        </div>
      </div>
    </section>

    <!-- Done-for-you setup -->
    <section class="py-16 px-4 bg-slate-50">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-4">We do the typing, you collect the fees</h2>
        <p class="text-center text-slate-600 mb-12 max-w-2xl mx-auto">Most gym owners give up on software when they have to type 200 members in. So we do that part for you.</p>
        <ol class="grid md:grid-cols-3 gap-6">
          <li v-for="(step, i) in setupSteps" :key="step.title" class="bg-white rounded-xl p-6 border border-slate-200">
            <div class="text-sm font-semibold text-primary-700 mb-2">Step {{ i + 1 }}</div>
            <h3 class="font-semibold text-slate-800 mb-2">{{ step.title }}</h3>
            <p class="text-sm text-slate-600">{{ step.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- Why MemberBook for Gyms -->
    <section class="py-16 px-4 bg-white">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-4">Why gym owners choose MemberBook</h2>
        <p class="text-center text-slate-600 mb-12 max-w-2xl mx-auto">MemberBook is gym member management software built for how Indian gyms actually work — cash payments, UPI, WhatsApp communication, and flexible plans.</p>
        <div class="grid md:grid-cols-2 gap-8">
          <div>
            <h3 class="font-semibold text-slate-800 mb-2">Built for Indian gyms</h3>
            <p class="text-sm text-slate-600 mb-6">Supports INR pricing, UPI payments, WhatsApp reminders, and the plan structures Indian gym members expect — monthly, quarterly, half-yearly, and annual.</p>
            <h3 class="font-semibold text-slate-800 mb-2">No technical setup</h3>
            <p class="text-sm text-slate-600 mb-6">We set it up for you from your register. No downloads, no installations, no IT team needed. Works on any phone or computer.</p>
          </div>
          <div>
            <h3 class="font-semibold text-slate-800 mb-2">Reduce payment defaults</h3>
            <p class="text-sm text-slate-600 mb-6">WhatsApp renewal reminders with your UPI ID go out before the plan ends. See exactly which members are about to expire and follow up before they lapse.</p>
            <h3 class="font-semibold text-slate-800 mb-2">Free forever, setup included</h3>
            <p class="text-sm text-slate-600 mb-6">MemberBook is free forever, and we set your gym up for free. No credit card, no contract. Paid plans are optional: Autopilot (₹199 a month) sends your fee reminders for you, and Pro (₹499 a month) adds your own website.</p>
          </div>
        </div>
        <div class="mt-8 text-center">
          <p class="text-sm text-slate-600">
            Want to estimate your gym's revenue potential?
            <NuxtLink to="/tools/gym-membership-revenue-calculator" class="text-primary-600 hover:text-primary-700 font-medium">Try the free gym revenue calculator</NuxtLink>
          </p>
        </div>
      </div>
    </section>

    <LocalCityLinks kind="gym" />

    <!-- Trust -->
    <section class="section" style="background: var(--paper); padding: clamp(48px, 6vw, 88px) 0;">
      <div class="wrap">
        <TrustPromise />
      </div>
    </section>

    <!-- CTA -->
    <section class="py-16 px-4 text-center bg-slate-800 text-white">
      <div class="max-w-xl mx-auto">
        <h2 class="text-3xl font-bold mb-4">Get paid on time from next week</h2>
        <p class="text-lg text-slate-300 mb-8">
          Send us your register on WhatsApp today. MemberBook and setup are both free.
        </p>
        <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-light">Send us your register</a>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";

useSeoMeta({
  title: "Gym Management Software India, Free Setup | MemberBook",
  description: "Gym management software for Indian gyms, set up for you for free. Send us your register and we load members, plans and due dates, and set up WhatsApp renewal reminders with UPI.",
  ogTitle: "Gym Management Software India, Free Setup | MemberBook",
  ogDescription: "Stop managing gym members in spreadsheets. Track memberships, payments, and attendance in one simple platform. Free gym membership app built for India.",
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: `${appUrl}/gym`,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: "Gym Management Software India, Free Setup | MemberBook",
  twitterDescription: "Free gym management software for India. Track members, manage subscriptions, collect payments, send WhatsApp reminders. Free forever.",
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [
    { rel: "canonical", href: `${appUrl}/gym` },
  ],
  script: [
    // LocalBusiness Schema for Gym Software
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "MemberBook - Gym Management Software",
        "applicationCategory": "BusinessApplication",
        "applicationSubCategory": "Gym Management Software",
        "operatingSystem": "Web Browser",
        "isAccessibleForFree": true,
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "INR",
        },
        "description": "Free gym management software for India. Track gym members, manage subscriptions, collect payments via UPI, and send WhatsApp reminders. Free gym membership app.",
        "featureList": [
          "Gym member management",
          "Subscription and plan tracking",
          "Payment collection (Cash, UPI, Bank Transfer)",
          "WhatsApp renewal reminders",
          "Attendance and check-in tracking",
          "Revenue analytics dashboard",
          "Multi-staff access",
        ],
      }),
    },
    // Breadcrumb
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": appUrl,
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Gym Management Software",
            "item": `${appUrl}/gym`,
          },
        ],
      }),
    },
  ],
});

const problems = [
  { title: "Lost in spreadsheets", description: "Managing hundreds of members in Excel is time-consuming and error-prone." },
  { title: "Missing payment reminders", description: "Manually tracking who hasn't paid and sending reminders via WhatsApp takes hours." },
  { title: "No visibility", description: "Can't see revenue trends, member growth, or which plans are most popular." },
  { title: "Poor attendance tracking", description: "Paper registers get lost and you can't track member attendance digitally." },
];

const gymFeatures = [
  { emoji: "👥", title: "Member Database", description: "Store all member details, photos, and contact info in one place." },
  { emoji: "📋", title: "Flexible Plans", description: "Create monthly, quarterly, or yearly plans with custom pricing." },
  { emoji: "💰", title: "Payment Tracking", description: "Record payments instantly. Track pending dues automatically." },
  { emoji: "🔔", title: "WhatsApp Reminders", description: "Send pre-filled payment reminders with one click via WhatsApp." },
  { emoji: "✅", title: "Check-In/Out", description: "Quick attendance tracking. See who's in the gym right now." },
  { emoji: "📊", title: "Analytics Dashboard", description: "Track revenue, member growth, and popular plans at a glance." },
];

const gymTypes = [
  { emoji: "🏋️", name: "Fitness Gyms" },
  { emoji: "🧘", name: "Yoga Studios" },
  { emoji: "🥊", name: "Boxing Gyms" },
  { emoji: "💃", name: "Dance Studios" },
];

const setupSteps = [
  { title: "Send us your register", text: "Photos of your register pages, or your Excel sheet, on WhatsApp." },
  { title: "We set up your gym", text: "Every member, plan, fee and due date entered, with WhatsApp reminders ready to send." },
  { title: "Fees come in on time", text: "Members get WhatsApp reminders with your UPI ID before their plan ends." },
];

const { setupHref } = useSupport();
const setupLink = computed(() => setupHref("Hi MemberBook team, I want you to set up my gym register.\n\nGym name:\nCity:\nNumber of members (approx):\n\nI'll send photos of the register / Excel sheet next."));
</script>
