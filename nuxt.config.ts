// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from "@tailwindcss/vite";
import { localPagePath, localPages } from "./app/data/local-pages";

const releaseId = process.env.NUXT_PUBLIC_RELEASE_ID || `build-${Date.now()}`;

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxt/eslint", "@nuxt/hints", "@nuxthub/core", "nuxt-auth-utils", "@nuxtjs/sitemap", "nuxt-gtag"],

  // Global SEO defaults
  app: {
    head: {
      htmlAttrs: {
        lang: "en-IN",
      },
      charset: "utf-8",
      viewport: "width=device-width, initial-scale=1",
      title: "MemberBook - Gym, Library and Coaching Fee Reminders, Set Up for You",
      meta: [
        { name: "description", content: "Free forever software for Indian gyms, libraries and coaching centres. Send us your register and we set it up for you: members, plans, due dates and WhatsApp reminders with your UPI pay link." },
        { name: "format-detection", content: "telephone=no" },
        // Open Graph defaults
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "MemberBook" },
        { property: "og:locale", content: "en_IN" },
        // Default share image; pages with their own og:image override it.
        { property: "og:image", content: "https://memberbook.in/og-image.png" },
        // Twitter Card defaults
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:site", content: "@memberbook" },
        { name: "twitter:image", content: "https://memberbook.in/og-image.png" },
        // Indian market targeting
        { name: "geo.region", content: "IN" },
        { name: "geo.placename", content: "India" },
        // Meta business domain verification (WhatsApp Cloud API)
        { name: "facebook-domain-verification", content: "dysv658f5r5hg964g2i8yh9fq7j0pj" },
      ],
      link: [
        // Favicons
        { rel: "icon", type: "image/svg+xml", href: "/brand/memberbook-mark.svg" },
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
        { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
        { rel: "manifest", href: "/site.webmanifest", key: "manifest" },
        // Brand fonts: Plus Jakarta Sans (UI and headlines), Instrument Serif (italic accents).
        // Served from our own domain (app/assets/css/fonts.css): Google Fonts' stylesheet
        // held up the first paint by about 0.75 s on a phone (PageSpeed, 21 Dec 2026).
        // The body font starts downloading with the page instead of after the CSS.
        { rel: "preload", href: "/fonts/plus-jakarta-sans-normal-latin.woff2", as: "font", type: "font/woff2", crossorigin: "" },
      ],
    },
  },

  // Canonical site URL for the sitemap and SEO modules (also set via NUXT_SITE_URL).
  site: {
    url: "https://memberbook.in",
    name: "MemberBook",
  },

  // Sitemap configuration
  sitemap: {
    exclude: [
      "/admin",
      "/admin/**",
      "/dashboard",
      "/dashboard/**",
      "/onboarding",
      "/outlets",
      "/invite/**",
      "/login",
      "/register",
      "/pay/**",
      "/checkin/**",
      "/join/**",
      "/r/**",
      "/ig",
      "/ig/**",
      "/yt",
      "/yt/**",
      "/social-media/**",
      "/review-poster/**",
      "/review/**",
      "/m/**",
    ],
    defaults: {
      changefreq: "weekly",
      priority: 0.7,
    },
    urls: [
      { loc: "/", changefreq: "daily", priority: 1.0 },
      { loc: "/member-management-software", changefreq: "weekly", priority: 0.9 },
      { loc: "/features", changefreq: "weekly", priority: 0.9 },
      { loc: "/about", changefreq: "monthly", priority: 0.8 },
      { loc: "/contact", changefreq: "monthly", priority: 0.8 },
      { loc: "/gym", changefreq: "weekly", priority: 0.9 },
      { loc: "/library", changefreq: "weekly", priority: 0.9 },
      { loc: "/tuition", changefreq: "weekly", priority: 0.9 },
      { loc: "/privacy", changefreq: "monthly", priority: 0.5 },
      { loc: "/terms", changefreq: "monthly", priority: 0.5 },
      { loc: "/blog", changefreq: "weekly", priority: 0.8 },
      { loc: "/blog/how-to-manage-gym-members", changefreq: "monthly", priority: 0.7 },
      { loc: "/blog/reduce-membership-payment-defaults", changefreq: "monthly", priority: 0.7 },
      { loc: "/blog/gym-owner-income-india", changefreq: "monthly", priority: 0.8 },
      { loc: "/blog/gym-bill-receipt-generator-india", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides", changefreq: "weekly", priority: 0.9 },
      { loc: "/guides/automatic-whatsapp-fee-reminders", changefreq: "monthly", priority: 0.9 },
      { loc: "/guides/gym-fee-reminder-message", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/library-seat-management-software", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/study-room-management-app", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/abhyasika-management-software", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/self-study-library-fee-collection", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/coaching-class-fee-management-software", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/tuition-fee-reminder-message", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/monthly-fee-register-format", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/gym-attendance-register-format", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/library-seat-register-format", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/student-attendance-register-format", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/gym-membership-form-format", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/library-admission-form-format", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/coaching-admission-form-format", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/fee-reminder-message-templates", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/memberbook-vs-excel-register", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/whatsapp-business-vs-memberbook", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/free-vs-paid-gym-software-india", changefreq: "monthly", priority: 0.8 },
      { loc: "/guides/best-free-membership-software-india", changefreq: "monthly", priority: 0.8 },
      { loc: "/tools", changefreq: "weekly", priority: 0.9 },
      { loc: "/tools/fee-reminder-message-generator", changefreq: "monthly", priority: 0.9 },
      { loc: "/tools/whatsapp-gym-renewal-reminder", changefreq: "monthly", priority: 0.8 },
      { loc: "/tools/tuition-fee-receipt-generator", changefreq: "monthly", priority: 0.8 },
      { loc: "/tools/gym-fee-receipt-generator", changefreq: "monthly", priority: 0.8 },
      { loc: "/tools/gym-membership-revenue-calculator", changefreq: "monthly", priority: 0.8 },
      ...localPages.map(p => ({ loc: localPagePath(p), changefreq: "monthly" as const, priority: 0.7 })),
    ],
  },

  // Google Analytics (181 KB of script) loads after the page is up and idle, or on
  // the first tap or scroll, instead of competing with our own code at start-up
  // (app/plugins/gtag-later.client.ts). Events sent before that wait in the queue.
  gtag: {
    initMode: "manual",
  },

  vite: {
    plugins: [tailwindcss()],
    build: {
      sourcemap: false,
    },
  },
  css: ["~/assets/css/fonts.css", "~/assets/css/main.css"],
  nitro: {
    preset: "cloudflare-module",
    experimental: { tasks: true },
    // 03:30 UTC = 09:00 IST. The same crons must be listed in wrangler.jsonc "triggers".
    scheduledTasks: {
      "30 3 * * *": ["reminders:daily", "addons:billing", "admin:digest"],
      // Every 10 minutes: WhatsApp auto-reply backup (server/tasks/inbox/check.ts), and
      // the zero-token AI-run backup (server/tasks/ai/wake.ts), which only acts once an
      // hour (minutes 40-49), and cold email (server/tasks/outreach/send.ts), a few at a time
      // 09:00-12:00 IST to stay under 50 subrequests per run, and the rest of the day's fee
      // reminders when the 09:00 run hit its send budget (server/utils/reminder-run.ts). One cron string: the Workers
      // Free plan allows 5 crons per account.
      // Also onboarding:nudge: one WhatsApp setup-help message to new owners who asked for it and stopped (server/tasks/onboarding/nudge.ts).
      // And owners:checkin: once an hour, one check-in email to an owner who stopped using the app 8-21 days ago (server/utils/owner-checkin.ts).
      "*/10 * * * *": ["inbox:check", "ai:wake", "outreach:send", "reminders:continue", "onboarding:nudge", "owners:checkin"],
    },
  },
  hub: {
    hosting: "cloudflare",
    db: "sqlite",
    // Member photos. In production use the Cloudflare R2 binding "BLOB";
    // in dev fall back to the local filesystem so `npm run dev` works without R2.
    blob: process.env.NODE_ENV === "production"
      ? { driver: "cloudflare-r2", binding: "BLOB" }
      : { driver: "fs", dir: ".data/hub/blob" },
  },
  runtimeConfig: {
    adminApiToken: "",
    adminPasswords: "",
    // Google Search Console read access for the SEO loop: the JSON key of a
    // service account added as a Restricted user on sc-domain:memberbook.in.
    // Secret NUXT_GSC_SERVICE_ACCOUNT; read via GET /api/admin/search-console.
    gscServiceAccount: "",
    // Meta WhatsApp Cloud API for automatic fee reminders. Off until
    // NUXT_WHATSAPP_CLOUD_ENABLED=true and the token and phone number id are set
    // (NUXT_WHATSAPP_CLOUD_ACCESS_TOKEN, NUXT_WHATSAPP_CLOUD_PHONE_NUMBER_ID, ...).
    // Setup steps: docs/whatsapp-cloud-api-setup.md
    // Email for new WhatsApp inbox messages (must be a verified Email Routing
    // destination; sent through the ALERT_EMAIL send_email binding).
    inboxAlertEmail: "",
    // Cold email from support@memberbook.in through Resend (server/utils/outreach.ts).
    // NUXT_RESEND_API_KEY is a secret; NUXT_OUTREACH_ENABLED=true switches sending on.
    resendApiKey: "",
    outreach: {
      enabled: "false",
      // Follow-ups count too. Pravin cut it back to 20 a day on 2026-11-29 (1 reply in 195 at 50 a day).
      dailyCap: 20,
    },
    // MemberBook's own UPI ID for add-on bills (NUXT_BILLING_UPI_ID). Until it is
    // set, owners with a bill see "we'll send payment details on WhatsApp".
    billingUpiId: "",
    billingPayeeName: "MemberBook",
    // AI tasks on claude.ai started only when work is queued (server/utils/ai-runs.ts).
    // Tokens are secrets: NUXT_AI_RUNS_UPLOADS_TOKEN, NUXT_AI_RUNS_SERVICES_TOKEN.
    aiRuns: {
      uploadsTriggerId: "trig_01JjNHwLeZYWntyTDmchbYP9",
      uploadsToken: "",
      servicesTriggerId: "trig_01PuQM49Eco6HLaXMiExcEkR",
      servicesToken: "",
    },
    whatsappCloud: {
      enabled: false,
      accessToken: "",
      phoneNumberId: "",
      appSecret: "",
      webhookVerifyToken: "",
      templateName: "fee_reminder",
      templateLanguage: "en",
      apiVersion: "v22.0",
      businessAccountId: "",
      appId: "",
      // Key for encrypting businesses' own WhatsApp tokens at rest
      // (NUXT_WHATSAPP_CLOUD_TOKEN_KEY). Falls back to the session password.
      tokenKey: "",
    },
    session: {
      maxAge: 60 * 60 * 24 * 365, // 1 year — effectively "no timeout"
    },
    oauth: {
      google: {
        clientId: "",
        clientSecret: "",
      },
    },
    public: {
      appUrl: "",
      releaseId,
      // Customer support channels shown in the app and on the website.
      // Override with NUXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER, NUXT_PUBLIC_SUPPORT_EMAIL
      // and NUXT_PUBLIC_SUPPORT_HOURS. Set the email to an empty string to hide it.
      supportWhatsappNumber: "919137849812",
      // WhatsApp contact links stay hidden until the support number is connected to the
      // Cloud API (Meta business verification). Set NUXT_PUBLIC_SUPPORT_WHATSAPP_LIVE=true then.
      supportWhatsappLive: false,
      // "Connect with WhatsApp" (Meta embedded signup) for businesses' own numbers:
      // NUXT_PUBLIC_WHATSAPP_SIGNUP_APP_ID and NUXT_PUBLIC_WHATSAPP_SIGNUP_CONFIG_ID
      // (Facebook Login for Business configuration). See docs/whatsapp-own-number.md.
      whatsappSignup: {
        appId: "",
        configId: "",
      },
      supportEmail: "support@memberbook.in",
      supportHours: "Mon to Sat, 10 AM to 7 PM IST",
    },
  },
});
