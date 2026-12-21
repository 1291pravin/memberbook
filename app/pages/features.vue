<template>
  <div class="mb">
    <!-- Hero -->
    <section class="hero" style="padding-bottom: clamp(40px, 5vw, 72px);">
      <div class="wrap">
        <span class="eyebrow">Features</span>
        <h1 style="margin-top: 22px; max-width: 18ch;">Everything you need to manage your members</h1>
        <p class="hero-sub" style="max-width: 52ch;">
          Built for Indian gyms, libraries and coaching centres that run on monthly fees. Members, plans, fees and WhatsApp reminders in one place, on your phone. Free forever, and we set it up for you.
        </p>
        <div class="hero-ctas">
          <NuxtLink to="/register" class="btn btn-accent" @click="trackCtaClick('features_hero_start')">Start free</NuxtLink>
          <NuxtLink to="/#pricing" class="btn btn-ghost">See plans and prices</NuxtLink>
        </div>
      </div>
    </section>

    <!-- What it looks like -->
    <section class="section" style="background: var(--paper-2); padding-top: clamp(48px, 6vw, 88px);">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="eyebrow">The heart of it</span>
            <h2 style="margin-top: 16px;">Who owes you, <em>and a one-tap reminder.</em></h2>
          </div>
          <p>Each morning MemberBook lists who is due and who is late. Remind them on WhatsApp with a pay link to your UPI ID, then mark them paid.</p>
        </div>
        <div style="margin-top: 44px;">
          <AppScreens kind="gym" />
        </div>
      </div>
    </section>

    <!-- Feature groups -->
    <section v-for="(group, gi) in groups" :key="group.title" class="section" :style="{ background: gi % 2 ? 'var(--paper-2)' : 'var(--paper)' }">
      <div class="wrap">
        <div class="sec-head">
          <div>
            <span class="eyebrow">{{ group.eyebrow }}</span>
            <h2 style="margin-top: 16px;">{{ group.title }}</h2>
          </div>
          <p>{{ group.lead }}</p>
        </div>
        <div class="fx-grid">
          <article v-for="f in group.items" :key="f.title" class="fx-card">
            <div class="fx-card__top">
              <span class="fx-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="f.icon" /></svg>
              </span>
              <span class="fx-plan" :class="`fx-plan--${f.plan}`">{{ planLabel[f.plan] }}</span>
            </div>
            <h3>{{ f.title }}</h3>
            <p>{{ f.text }}</p>
          </article>
        </div>
      </div>
    </section>

    <!-- Trust -->
    <section class="section" style="background: var(--paper);">
      <div class="wrap">
        <TrustPromise />
      </div>
    </section>

    <!-- CTA -->
    <section class="section" style="padding-top: 0;">
      <div class="wrap">
        <div class="cta-panel">
          <div>
            <h2>Free forever. <em>We set it up for you.</em></h2>
            <p>Send us your register, or look around yourself first. No card, no contract.</p>
          </div>
          <div class="right">
            <div class="ctas">
              <NuxtLink to="/register" class="btn btn-accent" @click="trackCtaClick('features_cta_start')">Start free</NuxtLink>
              <NuxtLink to="/contact" class="btn btn-ghost">Ask us a question</NuxtLink>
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
  title: "Features - MemberBook Member Management Software",
  description: "Everything MemberBook does for Indian gyms, libraries and coaching centres: fees due list, WhatsApp fee reminders with a UPI pay link, receipts and GST invoices, plans, check-in, library seat map and more. Free forever.",
  ogTitle: "MemberBook Features - Complete Member Management Solution",
  ogDescription: "Track members, manage subscriptions, record payments, send WhatsApp reminders. Everything you need in one simple platform.",
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: `${appUrl}/features`,
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: "MemberBook Features - All-in-One Member Management",
  twitterDescription: "Member tracking, subscriptions, payments, WhatsApp reminders and more. Built for gyms, libraries & tuition centers.",
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [
    { rel: "canonical", href: `${appUrl}/features` },
  ],
});

const { trackCtaClick } = useAnalytics();

type PlanKey = "free" | "autopilot" | "pro";
const planLabel: Record<PlanKey, string> = { free: "Free", autopilot: "Autopilot", pro: "Pro" };

// Every line must exist in the app today (CLAUDE.md "Public pages: only promise what ships").
// Plan labels follow shared/utils/plans.ts.
const I = {
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z",
  rupee: "M7 5h10M7 9h10M7 9c4 0 6 1.5 6 4s-2 4-6 4l8 6",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-5-5.5",
  layers: "M12 3 2 8l10 5 10-5-10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5",
  upload: "M12 16V4m0 0-4 4m4-4 4 4M4 20h16",
  form: "M5 3h14v18H5zM9 7h6M9 11h6M9 15h3",
  inbox: "M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z",
  seat: "M6 4h12v8H6zM4 12h16v4H4zM6 16v4M18 16v4",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9S9.5 5.7 12 3z",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z",
  gift: "M4 10h16v11H4zM2 6h20v4H2zM12 6v15M12 6c-1-3-5-3-5 0M12 6c1-3 5-3 5 0",
  bot: "M8 8V5m8 3V5M5 8h14v11H5zM9 13h.01M15 13h.01M9 17h6",
  team: "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5",
  branch: "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9",
  wallet: "M3 7h18v12H3zM3 7l3-4h12l3 4M16 13h2",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  download: "M12 4v11m0 0-4-4m4 4 4-4M5 20h14",
};

type Feature = { title: string; text: string; icon: string; plan: PlanKey };
const groups: { eyebrow: string; title: string; lead: string; items: Feature[] }[] = [
  {
    eyebrow: "Collect your fees",
    title: "Get paid on time without chasing.",
    lead: "The part owners use every day: a clear list of who owes you, and a polite reminder that makes paying easy.",
    items: [
      { title: "Fees due, every morning", text: "One list of who is late and who is due in the next few days, with the amount and how many times you've reminded them.", icon: I.list, plan: "free" },
      { title: "WhatsApp reminders with a pay link", text: "Tap Remind and WhatsApp opens with the message ready, including a link to pay your UPI ID. Members don't install anything.", icon: I.chat, plan: "free" },
      { title: "Reminders sent for you", text: "On Autopilot we send the reminders every morning from MemberBook's WhatsApp number, with your business name. You choose when and how often.", icon: I.bolt, plan: "autopilot" },
      { title: "\"I have paid\" in one tap", text: "Members tap \"I have paid\" on the pay link. You get an email and confirm with one tap, and reminders stop.", icon: I.rupee, plan: "free" },
      { title: "Receipts and GST invoices", text: "Every payment gets a receipt you can share. Add your GSTIN and get GST invoices. On Autopilot, members get a WhatsApp thank-you with the PDF.", icon: I.doc, plan: "free" },
      { title: "Instalments, pausing and renewals", text: "Split a fee into parts, pause a membership while someone is away, and renew in two taps.", icon: I.clock, plan: "free" },
    ],
  },
  {
    eyebrow: "Members and plans",
    title: "Your register, but it does the maths.",
    lead: "Everything you write in the register today, in one list you can search in a second, on any phone or computer.",
    items: [
      { title: "Every member in one place", text: "Name, phone, photo, email, address, birthday, plan, joining date and due date. Search by name or phone.", icon: I.users, plan: "free" },
      { title: "Plans in rupees", text: "Monthly, quarterly, half-yearly, yearly or any length you like, each with its own fee.", icon: I.layers, plan: "free" },
      { title: "We load your register", text: "Send photos of your register or your Excel sheet and we type every member in for you, free. You can also import a CSV yourself.", icon: I.upload, plan: "free" },
      { title: "Online joining form", text: "Share one link. New members fill in their details on their phone, and you approve them into your list.", icon: I.form, plan: "free" },
      { title: "Enquiries", text: "Note every walk-in and call, and mark it new, contacted, joined or lost, so no enquiry is forgotten.", icon: I.inbox, plan: "free" },
      { title: "Payments by any method", text: "Record cash, UPI, card or bank transfer, and see every payment a member has made.", icon: I.wallet, plan: "free" },
    ],
  },
  {
    eyebrow: "Libraries, gyms and classes",
    title: "Made for how your place works.",
    lead: "A few things a generic tool doesn't do, because they matter to the businesses we're built for.",
    items: [
      { title: "Library seat map", text: "See which seats are taken and which are free, set up batches, and give each student a seat.", icon: I.seat, plan: "free" },
      { title: "Self check-in by QR", text: "Put up a QR code. Members scan it to check themselves in, and you see who came today and their history.", icon: I.qr, plan: "free" },
      { title: "More than one branch", text: "Run several outlets from one login and switch between them.", icon: I.branch, plan: "free" },
      { title: "Staff logins", text: "Add staff with their own login, so the front desk can record payments and check-ins without your password.", icon: I.team, plan: "free" },
      { title: "Expenses and reports", text: "Note rent, salaries and bills, and see collections and members over time in simple charts.", icon: I.chart, plan: "free" },
      { title: "Export any time", text: "Download your members and payments as an Excel (CSV) file whenever you want.", icon: I.download, plan: "free" },
    ],
  },
  {
    eyebrow: "Bring in members",
    title: "Help new people find you.",
    lead: "Small things that bring in new members and keep the ones you have.",
    items: [
      { title: "Free business page", text: "A simple page for your gym, library or class with your plans and an enquiry form that comes to you.", icon: I.globe, plan: "free" },
      { title: "Google review poster", text: "Print a QR poster that takes members straight to your Google review page.", icon: I.star, plan: "free" },
      { title: "Birthday and \"we miss you\" messages", text: "Birthday wishes, and a friendly note to members who stopped coming.", icon: I.gift, plan: "autopilot" },
      { title: "Website and review replies", text: "A ready-made website for your business, and reply drafts for your Google reviews for you to check and post.", icon: I.globe, plan: "pro" },
      { title: "WhatsApp assistant", text: "Answers enquiries on WhatsApp day and night from your fees and the facts you give it, and passes each lead to you.", icon: I.bot, plan: "pro" },
    ],
  },
];
</script>

<style scoped>
.fx-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--gap-card, 20px); margin-top: 40px; }
@media (max-width: 1040px) { .fx-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 620px) { .fx-grid { grid-template-columns: 1fr; gap: 14px; } }
.fx-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 22px; display: flex; flex-direction: column; gap: 10px; }
.fx-card h3 { font-size: 20px; color: var(--ink); margin: 0; }
.fx-card p { margin: 0; color: var(--ink-2); font-size: 14.5px; line-height: 1.5; }
.fx-card__top { display: flex; align-items: center; justify-content: space-between; }
.fx-icon { width: 40px; height: 40px; border-radius: 12px; background: var(--accent-soft); color: var(--accent-2); display: inline-flex; align-items: center; justify-content: center; }
.fx-plan { font-size: 11.5px; font-weight: 600; padding: 4px 10px; border-radius: 99px; background: var(--paper-2); color: var(--ink-2); border: 1px solid var(--border); }
.fx-plan--autopilot { background: var(--accent-soft); color: var(--accent-2); border-color: transparent; }
.fx-plan--pro { background: var(--butter); color: #7A4B00; border-color: transparent; }
</style>
