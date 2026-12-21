<template>
  <div>
    <!-- Hero -->
    <section class="py-16 px-4 text-center bg-gradient-to-b from-primary-50 to-white">
      <div class="max-w-3xl mx-auto">
        <h1 class="text-4xl font-bold text-slate-800 sm:text-5xl">
          Library Management Software
          <span class="text-primary-600">for India</span>
        </h1>
        <p class="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">
          Send us your student register or Excel sheet. We load every student, seat, shift and due date into MemberBook for free, and set up WhatsApp fee reminders with your UPI ID.
        </p>
        <div class="mt-8 flex flex-wrap gap-3 justify-center">
          <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-accent">Send us your register</a>
          <NuxtLink to="/register" class="btn btn-light">Set it up myself</NuxtLink>
        </div>
        <p class="mt-4 text-sm text-slate-600">Free forever, with free setup. We load your students, seats and due dates for you.</p>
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
          <p>This is what you and your students see. Students need no app: the reminder comes on WhatsApp and they pay your UPI ID.</p>
        </div>
        <div style="margin-top: 40px;">
          <AppScreens kind="library" />
        </div>
      </div>
    </section>

    <!-- Problems We Solve -->
    <section class="py-16 px-4 bg-slate-50">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Common library management challenges</h2>
        <div class="grid md:grid-cols-2 gap-6">
          <div v-for="problem in problems" :key="problem.title" class="bg-white rounded-xl p-6 border-l-4 border-red-500">
            <h3 class="font-semibold text-slate-800 mb-2">❌ {{ problem.title }}</h3>
            <p class="text-sm text-slate-600">{{ problem.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Features for Libraries -->
    <section class="py-16 px-4">
      <div class="max-w-5xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Everything your library needs</h2>
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div v-for="feature in libraryFeatures" :key="feature.title" class="text-center">
            <div class="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <span class="text-3xl">{{ feature.emoji }}</span>
            </div>
            <h3 class="font-semibold text-slate-800 mb-2">{{ feature.title }}</h3>
            <p class="text-sm text-slate-600">{{ feature.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Use Cases -->
    <section class="py-16 px-4 bg-primary-50">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-4">Perfect for all types of libraries</h2>
        <p class="text-center text-slate-600 mb-12">From small reading rooms to large self-study libraries.</p>
        <div class="grid md:grid-cols-3 gap-6">
          <div v-for="type in libraryTypes" :key="type.name" class="bg-white rounded-xl p-6 text-center">
            <div class="text-4xl mb-3">{{ type.emoji }}</div>
            <h3 class="font-semibold text-slate-800 mb-2">{{ type.name }}</h3>
            <p class="text-xs text-slate-600">{{ type.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Benefits -->
    <section class="py-16 px-4">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Why MemberBook works for libraries</h2>
        <div class="space-y-6">
          <div v-for="benefit in benefits" :key="benefit.title" class="flex gap-4 items-start">
            <div class="flex-shrink-0 w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <span class="text-green-600 text-xl">✓</span>
            </div>
            <div>
              <h3 class="font-semibold text-slate-800 mb-1">{{ benefit.title }}</h3>
              <p class="text-slate-600">{{ benefit.description }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <LocalCityLinks kind="library" />

    <!-- Trust -->
    <section class="section" style="background: var(--paper); padding: clamp(48px, 6vw, 88px) 0;">
      <div class="wrap">
        <TrustPromise />
      </div>
    </section>

    <!-- CTA -->
    <section class="py-16 px-4 text-center bg-slate-800 text-white">
      <div class="max-w-xl mx-auto">
        <h2 class="text-3xl font-bold mb-4">Ready to modernize your library?</h2>
        <p class="text-lg text-slate-400 mb-8">
          Free forever, and we load your students, seats and due dates for you.
        </p>
        <NuxtLink to="/register" class="btn btn-light">Start free</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const { setupHref } = useSupport();
const setupLink = computed(() => setupHref("Hi MemberBook team, I want you to set up my library register.\n\nLibrary name:\nCity:\nNumber of students (approx):\n\nI'll send photos of the register / Excel sheet next."));
const appUrl = config.public.appUrl || "https://memberbook.in";

useSeoMeta({
  title: "Library Management Software India, Free Setup | MemberBook",
  description: "Library and study room management software for India, set up for you for free. We load students, seats and due dates, and set up WhatsApp fee reminders with UPI.",
  ogTitle: "Library Management Software Made Simple - MemberBook",
  ogDescription: "Manage library members, subscriptions, and payments in one simple platform. Built for Indian libraries.",
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: `${appUrl}/library`,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: "Library Management Software for India",
  twitterDescription: "Track members, collect fees, send WhatsApp reminders. Simple library management built for India.",
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [
    { rel: "canonical", href: `${appUrl}/library` },
  ],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "MemberBook Library Management Software",
        "applicationCategory": "BusinessApplication",
        "applicationSubCategory": "Library Management Software",
        "operatingSystem": "Web Browser",
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "INR",
        },
        "description": "Simple library management software for Indian libraries. Track members, manage subscriptions, and collect fees.",
        "featureList": [
          "Member management",
          "Subscription tracking",
          "Payment collection",
          "WhatsApp reminders",
          "Check-in tracking",
          "Analytics dashboard",
        ],
      }),
    },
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
            "name": "Library Management Software",
            "item": `${appUrl}/library`,
          },
        ],
      }),
    },
  ],
});

const problems = [
  { title: "Manual register tracking", description: "Paper registers get messy and you can't search member history easily." },
  { title: "Fee collection hassle", description: "Tracking who paid, who's pending, and sending reminders manually is tedious." },
  { title: "Membership renewal chaos", description: "Hard to know whose membership is expiring and needs renewal." },
  { title: "No digital records", description: "Everything in notebooks makes it hard to generate reports or see trends." },
];

const libraryFeatures = [
  { emoji: "👥", title: "Member Records", description: "Digital database of all library members with contact info and photos." },
  { emoji: "📅", title: "Membership Plans", description: "Monthly, quarterly, or yearly memberships with flexible pricing." },
  { emoji: "💳", title: "Fee Collection", description: "Track monthly fees, pending dues and every payment." },
  { emoji: "📱", title: "WhatsApp Alerts", description: "Send renewal reminders and payment notifications via WhatsApp." },
  { emoji: "✅", title: "Visit Tracking", description: "Quick check-in to track library visits and member engagement." },
  { emoji: "📊", title: "Reports", description: "See active members, revenue, and membership trends instantly." },
];

const libraryTypes = [
  { emoji: "🪑", name: "Self-study Libraries", description: "Seats and shifts for students preparing for exams" },
  { emoji: "📖", name: "Reading Rooms", description: "For subscription-based reading spaces" },
  { emoji: "🎓", name: "Study Centers", description: "For libraries with study hall facilities" },
];

const benefits = [
  { title: "No more typing reminders", description: "Each reminder is one tap, with the amount and UPI pay link filled in. On the Autopilot plan we send them for you." },
  { title: "Never Miss Renewals", description: "Automatic alerts for expiring memberships so you can follow up on time." },
  { title: "Professional Image", description: "Digital receipts and organized records make your library look more professional." },
  { title: "Grow Your Library", description: "See which plans and shifts sell best, and how much you collect each month." },
];
</script>
