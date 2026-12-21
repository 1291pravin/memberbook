<template>
  <div>
    <!-- Hero -->
    <section class="py-16 px-4 text-center bg-gradient-to-b from-primary-50 to-white">
      <div class="max-w-3xl mx-auto">
        <h1 class="text-4xl font-bold text-slate-800 sm:text-5xl">
          Tuition Center Management
          <span class="text-primary-600">Made Easy</span>
        </h1>
        <p class="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">
          Send us your student register or Excel sheet. We load every student, batch and fee date into MemberBook for free, and set up WhatsApp fee reminders to parents with your UPI ID.
        </p>
        <div class="mt-8 flex flex-wrap gap-3 justify-center">
          <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-accent">Send us your register</a>
          <NuxtLink to="/register" class="btn btn-light">Set it up myself</NuxtLink>
        </div>
        <p class="mt-4 text-sm text-slate-600">Free forever, with free setup. We load your students, batches and fee dates for you.</p>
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
          <p>This is what you and the parents see. Nobody installs an app: the reminder comes on WhatsApp and they pay your UPI ID.</p>
        </div>
        <div style="margin-top: 40px;">
          <AppScreens kind="tuition" />
        </div>
      </div>
    </section>

    <!-- Problems We Solve -->
    <section class="py-16 px-4 bg-slate-50">
      <div class="max-w-4xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Common tuition center challenges</h2>
        <div class="grid md:grid-cols-2 gap-6">
          <div v-for="problem in problems" :key="problem.title" class="bg-white rounded-xl p-6 border-l-4 border-red-500">
            <h3 class="font-semibold text-slate-800 mb-2">❌ {{ problem.title }}</h3>
            <p class="text-sm text-slate-600">{{ problem.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Features for Tuition Centers -->
    <section class="py-16 px-4">
      <div class="max-w-5xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Everything your coaching center needs</h2>
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div v-for="feature in tuitionFeatures" :key="feature.title" class="text-center">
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
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-4">Perfect for all types of coaching centers</h2>
        <p class="text-center text-slate-600 mb-12">Whether you teach one subject or run a full coaching institute.</p>
        <div class="grid md:grid-cols-4 gap-6">
          <div v-for="type in tuitionTypes" :key="type.name" class="bg-white rounded-xl p-6 text-center">
            <div class="text-4xl mb-3">{{ type.emoji }}</div>
            <h3 class="font-semibold text-slate-800 text-sm">{{ type.name }}</h3>
          </div>
        </div>
      </div>
    </section>

    <!-- Benefits -->
    <section class="py-16 px-4">
      <div class="max-w-3xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-slate-800 mb-12">Why MemberBook works for coaching centres</h2>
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


    <LocalCityLinks kind="coaching" />

    <!-- Trust -->
    <section class="section" style="background: var(--paper); padding: clamp(48px, 6vw, 88px) 0;">
      <div class="wrap">
        <TrustPromise />
      </div>
    </section>

    <!-- CTA -->
    <section class="py-16 px-4 text-center bg-slate-800 text-white">
      <div class="max-w-xl mx-auto">
        <h2 class="text-3xl font-bold mb-4">Ready to simplify your tuition center?</h2>
        <p class="text-lg text-slate-400 mb-8">
          Free forever, and we load your students, batches and fee dates for you.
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
const setupLink = computed(() => setupHref("Hi MemberBook team, I want you to set up my coaching centre register.\n\nCoaching centre name:\nCity:\nNumber of students (approx):\n\nI'll send photos of the register / Excel sheet next."));
const appUrl = config.public.appUrl || "https://memberbook.in";

useSeoMeta({
  title: "Coaching & Tuition Fee Management Software India | MemberBook",
  description: "Fee management for coaching classes and tuition centres in India, set up for you for free. We load students and batches, and set up WhatsApp fee reminders to parents with UPI.",
  ogTitle: "Tuition Center Management Software Made Simple - MemberBook",
  ogDescription: "Manage students, track fees, and handle batches effortlessly. Perfect for coaching classes and tuition centers in India.",
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: `${appUrl}/tuition`,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: "Tuition Center Management Software for India",
  twitterDescription: "Track students, collect fees, send WhatsApp reminders. Built for Indian coaching classes.",
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [
    { rel: "canonical", href: `${appUrl}/tuition` },
  ],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "MemberBook Tuition Center Management Software",
        "applicationCategory": "BusinessApplication",
        "applicationSubCategory": "Education Management Software",
        "operatingSystem": "Web Browser",
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "INR",
        },
        "description": "Simple student and fee management software for Indian coaching classes and tuition centers. Track students, collect fees, and manage batches.",
        "featureList": [
          "Student management",
          "Fee collection",
          "Batch management",
          "WhatsApp reminders",
          "Attendance tracking",
          "Payment analytics",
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
            "name": "Tuition Center Management",
            "item": `${appUrl}/tuition`,
          },
        ],
      }),
    },
  ],
});

const problems = [
  { title: "Fee tracking nightmare", description: "Remembering who paid, who's pending, and when to follow up is overwhelming." },
  { title: "Manual attendance", description: "Taking attendance on paper and maintaining records is time-consuming." },
  { title: "Parent communication", description: "Informing parents about fees, attendance, or updates via individual messages takes hours." },
  { title: "No visibility", description: "Can't easily see total revenue, student count, or which batches are most popular." },
];

const tuitionFeatures = [
  { emoji: "👨‍🎓", title: "Student Database", description: "Maintain complete student records with parent contact details and photos." },
  { emoji: "💰", title: "Fee Management", description: "Track monthly fees, pending payments, and payment history automatically." },
  { emoji: "📚", title: "Batch/Course Plans", description: "Create different fee structures for different subjects or batches." },
  { emoji: "📱", title: "WhatsApp Notifications", description: "Send fee reminders to parents on WhatsApp, with a UPI pay link in every message." },
  { emoji: "✅", title: "Attendance Tracking", description: "Students check in by scanning a QR code, and you see who came each day." },
  { emoji: "📊", title: "Revenue Analytics", description: "Track fee collection, pending dues, and revenue trends monthly." },
];

const tuitionTypes = [
  { emoji: "🔢", name: "Math Tuitions" },
  { emoji: "🔬", name: "Science Classes" },
  { emoji: "🗣️", name: "Language Coaching" },
  { emoji: "🎓", name: "Competitive Exams" },
];

const benefits = [
  { title: "Automated Fee Reminders", description: "On the Autopilot plan (₹199 a month, 14 days free), WhatsApp reminders go to parents by themselves. On Free, each one is a single tap." },
  { title: "Professional Image", description: "Digital records and systematic fee collection make your center look more organized to parents." },
  { title: "Better Parent Trust", description: "Each student gets a private page with their plan, dues and receipts, so parents can check any time." },
  { title: "Focus on Teaching", description: "Spend less time on admin work and more time preparing lessons and teaching students." },
];
</script>
