<template>
  <div class="mb">
    <section class="hero" style="padding-bottom: clamp(36px, 5vw, 64px);">
      <div class="wrap">
        <span class="eyebrow">About us</span>
        <h1 style="margin-top: 22px; max-width: 16ch;">About MemberBook</h1>
        <p class="hero-sub" style="max-width: 50ch;">
          MemberBook is small software made in India to help gyms, libraries and coaching centres get paid on time, without a register, a spreadsheet or chasing anyone.
        </p>
      </div>
    </section>

    <section class="section" style="background: var(--paper-2); padding-top: clamp(48px, 6vw, 88px);">
      <div class="wrap ab-two">
        <div>
          <span class="eyebrow">Why we built it</span>
          <h2 style="margin-top: 16px;">Owners lose money to forgotten fees.</h2>
        </div>
        <div class="ab-prose">
          <p>Most gyms, libraries and classes in India still run on a paper register, an Excel sheet and WhatsApp. Every month the owner turns pages to find who hasn't paid, then messages each person one by one. Some fees are simply forgotten.</p>
          <p>The software built for this is usually made for big chains or for other countries: priced in dollars, full of features nobody uses, and it expects you to type in 200 members before it is any use.</p>
          <p>So we made MemberBook the other way round. It is free, it works on the phone you already have, and if you send us your register we do the typing for you. Then it does one job well: every morning it tells you who owes you, and helps you remind them politely on WhatsApp with a link to pay your UPI ID.</p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap ab-two">
        <div>
          <span class="eyebrow">How we make money</span>
          <h2 style="margin-top: 16px;">Free forever. Paid only if you want more.</h2>
        </div>
        <div class="ab-prose">
          <p>The Free plan, and loading your register, are free forever. There's no card and no contract, and no limit on members.</p>
          <p>We earn when an owner chooses to pay for more: {{ autopilot.name }} ({{ planRupees(autopilot.monthly) }} a month) sends the fee reminders for you every morning, and {{ pro.name }} ({{ planRupees(pro.monthly) }} a month) adds a website, Google review replies and a WhatsApp assistant. Both start with {{ PLAN_TRIAL_DAYS }} days free, and nothing is charged automatically: you pay by UPI only if you want to keep the plan.</p>
          <p>That's the whole business. We don't sell data and we don't show ads.</p>
        </div>
      </div>
    </section>

    <section class="section" style="background: var(--paper-2);">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="eyebrow">Your members' data</span>
            <h2 style="margin-top: 16px;">What happens to your register.</h2>
          </div>
          <p>You're trusting us with your members' names and phone numbers. Here is exactly how we look after them.</p>
        </div>
        <div class="ab-grid">
          <article v-for="f in dataFacts" :key="f.title" class="ab-card">
            <h3>{{ f.title }}</h3>
            <p>{{ f.text }}</p>
          </article>
        </div>
        <p class="ab-foot">The full details, including every service provider we use, are in our <NuxtLink to="/privacy">privacy policy</NuxtLink>. It follows India's Digital Personal Data Protection Act, 2023.</p>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="eyebrow">Who it's for</span>
            <h2 style="margin-top: 16px;">Places that run on monthly fees.</h2>
          </div>
          <p>If your members pay you every month and you keep track in a register, MemberBook is for you.</p>
        </div>
        <div class="ab-grid ab-grid--three">
          <NuxtLink v-for="b in serve" :key="b.title" :to="b.to" class="ab-card ab-card--link">
            <h3>{{ b.title }}</h3>
            <p>{{ b.text }}</p>
            <span class="ab-more">See how it works &rarr;</span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section class="section" style="background: var(--paper-2);">
      <div class="wrap">
        <TrustPromise :show-about-link="false" eyebrow="Before you start" />
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="cta-panel">
          <div>
            <h2>Talk to us <em>first, if you like.</em></h2>
            <p>
              <template v-if="whatsappDisplay">WhatsApp us at {{ whatsappDisplay }}<template v-if="email"> or email {{ email }}</template>.</template>
              <template v-else-if="email">Email us at {{ email }}.</template>
              <template v-if="hours"> We answer {{ hours }}.</template>
            </p>
          </div>
          <div class="right">
            <div class="ctas">
              <a v-if="whatsappDisplay" :href="whatsappHref" target="_blank" rel="noopener" class="btn btn-accent">WhatsApp us</a>
              <NuxtLink to="/register" class="btn btn-ghost">Start free</NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";

useSeoMeta({
  title: "About Us - MemberBook Member Management Software",
  description: "Who makes MemberBook, how it makes money (optional paid plans, never your data), and how your members' data is stored, kept private and deleted. Free member and fee software made in India.",
  ogTitle: "About MemberBook - Built for Indian Small Businesses",
  ogDescription: "Simple, affordable member management software designed specifically for gyms, libraries, and tuition centers in India.",
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: `${appUrl}/about`,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: "About MemberBook - Member Management Made Simple",
  twitterDescription: "Learn about our mission to empower Indian small businesses with simple member management tools.",
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [
    { rel: "canonical", href: `${appUrl}/about` },
  ],
  script: [
    // Organization Schema
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "MemberBook",
        "url": appUrl,
        "logo": `${appUrl}/logo.png`,
        "description": "Simple member management software for Indian small businesses including gyms, libraries, and tuition centers",
        "foundingDate": "2025",
        "address": {
          "@type": "PostalAddress",
          "addressCountry": "IN",
        },
        "areaServed": {
          "@type": "Country",
          "name": "India",
        },
        "contactPoint": {
          "@type": "ContactPoint",
          "contactType": "Customer Support",
          "areaServed": "IN",
          "availableLanguage": ["English", "Hindi"],
        },
      }),
    },
  ],
});

const { whatsappDisplay, whatsappLink, email, hours } = useSupport();
const whatsappHref = computed(() => whatsappLink());
const autopilot = getPlanDef("autopilot");
const pro = getPlanDef("pro");

const dataFacts = [
  { title: "Only your business sees it", text: "Each business can see only its own members and payments. Staff see it only if you add them." },
  { title: "Stored safely", text: "Everything travels over HTTPS, passwords are stored only as a secure hash, and secret keys are encrypted. The main database is with Cloudflare in the Asia-Pacific region." },
  { title: "Never sold", text: "We don't sell or rent anyone's data, and there are no ads in MemberBook. We share only what each service provider needs to run it, and we list them in the privacy policy." },
  { title: "Yours to take or delete", text: "Download your members and payments any time. Ask us to delete your business and we do it within 30 days, apart from bills the law asks us to keep." },
];

const serve = [
  { title: "Gyms and fitness studios", text: "Monthly, quarterly and yearly memberships, renewals and members who quietly stop coming.", to: "/gym" },
  { title: "Self-study libraries", text: "Seats, batches and monthly seat fees for libraries, reading rooms and abhyasikas.", to: "/library" },
  { title: "Coaching and tuition classes", text: "Students, batches and monthly or instalment fees, with reminders that go to parents.", to: "/tuition" },
];
</script>

<style scoped>
.ab-two { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: clamp(28px, 5vw, 80px); align-items: start; }
@media (max-width: 880px) { .ab-two { grid-template-columns: 1fr; } }
.ab-two h2 { font-size: var(--fs-h2); color: var(--ink); }
.ab-prose p { margin: 0 0 16px; color: var(--ink-2); font-size: 17px; line-height: 1.6; max-width: 62ch; }
.ab-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--gap-card, 20px); margin-top: 40px; }
.ab-grid--three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
@media (max-width: 1040px) { .ab-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ab-grid--three { grid-template-columns: 1fr; } }
@media (max-width: 620px) { .ab-grid { grid-template-columns: 1fr; } }
.ab-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 22px; display: flex; flex-direction: column; gap: 10px; }
.ab-card h3 { font-size: 20px; color: var(--ink); margin: 0; }
.ab-card p { margin: 0; color: var(--ink-2); font-size: 14.5px; line-height: 1.5; }
.ab-card--link { transition: border-color .15s ease, transform .15s ease; }
.ab-card--link:hover { border-color: var(--border-strong); transform: translateY(-1px); }
.ab-more { margin-top: auto; color: var(--accent-2); font-weight: 600; font-size: 14px; }
.ab-foot { margin-top: 24px; color: var(--ink-2); font-size: 14.5px; }
.ab-foot a { color: var(--accent-2); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
</style>
