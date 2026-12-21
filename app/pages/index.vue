<template>
  <div ref="homeRef" class="mb" :class="{ 'scroll-reveal-ready': scrollRevealReady }">
    <!-- ───────────────────────── Hero + demo video ───────────────────────── -->
    <section class="hero">
      <div class="wrap">
        <div class="hero-layout-split">
          <div class="hero-copy">
            <span class="eyebrow">For gyms, libraries and coaching centres</span>
            <h1 style="margin-top: 22px;">
              We load your register.
              You get paid <del class="strike">late</del> on time.
            </h1>
            <p class="hero-sub">
              Free forever. Send us a photo of your register and we set everything up for you. Then we collect your fees with WhatsApp reminders and UPI pay links.
            </p>
            <div class="hero-ctas">
              <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-accent" @click="trackCtaClick('home_hero_send_register')">
                <IcWhatsapp v-if="setupLink.startsWith('http')" :size="15" color="currentColor" /> Send us your register
              </a>
              <NuxtLink to="/register" class="btn btn-ghost" @click="trackCtaClick('home_hero_self_serve')">
                Or set it up yourself
              </NuxtLink>
            </div>
            <div class="hero-note">
              <span v-for="n in heroNotes" :key="n" style="display: inline-flex; align-items: center; gap: 6px;">
                <span class="check"><IcCheck :size="9" /></span> {{ n }}
              </span>
            </div>
          </div>

          <div id="demo" class="hero-stage">
            <figure class="hero-photo-frame demo-frame demo-frame--portrait">
              <video
                ref="demoVideo"
                poster="/brand/memberbook-cartoon-poster.webp"
                width="720"
                height="1280"
                autoplay
                muted
                loop
                playsinline
                controls
                preload="metadata"
                aria-label="22-second cartoon in Hindi with English captions: chasing members for fees every month, and how MemberBook shows who owes, sends WhatsApp reminders with UPI pay links and keeps library seats in one place"
              >
                <source src="/brand/memberbook-cartoon.webm" type="video/webm">
                <source src="/brand/memberbook-cartoon.mp4" type="video/mp4">
              </video>
            </figure>
            <p class="demo-caption">A 22-second story in Hindi. Tap the speaker for sound.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ───────────────────── How it works ───────────────────── -->
    <section id="how-it-works" class="section" style="background: var(--paper);">
      <div class="wrap" data-scroll-reveal>
        <div class="sec-head">
          <div>
            <span class="eyebrow">How it works</span>
            <h2 style="margin-top: 16px;">You send a photo. <em>We do the typing.</em></h2>
          </div>
        </div>

        <div class="workflow-grid workflow-grid--three workflow-grid--compact">
          <article v-for="(item, index) in setupSteps" :key="item.title" class="workflow-card">
            <span class="workflow-card__step">STEP {{ String(index + 1).padStart(2, "0") }}</span>
            <div class="workflow-card__icon">
              <component :is="item.icon" :size="19" />
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.text }}</p>
          </article>
        </div>

        <p class="audience-line">
          Made for
          <NuxtLink to="/gym">gyms</NuxtLink>,
          <NuxtLink to="/library">libraries</NuxtLink> and
          <NuxtLink to="/tuition">coaching centres</NuxtLink>.
          See how our <NuxtLink to="/member-management-software">member management software</NuxtLink> works, or look up <NuxtLink to="/member-book">Member Book software</NuxtLink>.
        </p>
      </div>
    </section>

    <!-- ───────────────────── See the app ───────────────────── -->
    <section id="see-it" class="section" style="background: var(--paper-2);">
      <div class="wrap" data-scroll-reveal>
        <div class="sec-head">
          <div>
            <span class="eyebrow">What it looks like</span>
            <h2 style="margin-top: 16px;">From "who owes me?" to <em>paid, in three taps.</em></h2>
          </div>
          <p>This is what you and your members see. No app for them to install: the reminder comes on WhatsApp and they pay your UPI ID.</p>
        </div>
        <div style="margin-top: 44px;">
          <AppScreens kind="gym" />
        </div>
      </div>
    </section>

    <!-- ───────────────────── Trust ───────────────────── -->
    <section id="trust" class="section" style="background: var(--paper);">
      <div class="wrap" data-scroll-reveal>
        <TrustPromise />
        <div class="hero-ctas" style="margin-top: 30px;">
          <NuxtLink to="/register" class="btn btn-accent" @click="trackCtaClick('home_trust_try_first')">Look around first, free</NuxtLink>
        </div>
      </div>
    </section>

    <!-- ───────────────────── Pricing ───────────────────── -->
    <section id="pricing" class="section" style="background: var(--paper-2);">
      <div class="wrap" data-scroll-reveal>
        <div class="sec-head">
          <div>
            <span class="eyebrow">Pricing</span>
            <h2 style="margin-top: 16px;">Free forever. <em>Let us do more when you want.</em></h2>
          </div>
          <p>Three simple plans. No card, no contract, and both paid plans start with {{ PLAN_TRIAL_DAYS }} days free.</p>
        </div>

        <div class="pricing">
          <div v-for="p in PLANS" :key="p.key" class="plan" :class="{ featured: p.key === 'autopilot' }">
            <span v-if="p.key === 'autopilot'" class="ribbon">Recommended</span>
            <h3>{{ p.name }}</h3>
            <div class="price">{{ p.monthly ? planRupees(p.monthly) : '₹0' }}<small>&nbsp;{{ p.monthly ? 'a month' : 'forever' }}</small></div>
            <p class="blurb">
              {{ p.tagline }}
              <template v-if="p.yearly"><br>Or {{ planRupees(p.yearly) }} a year (2 months free).</template>
            </p>
            <p v-if="p.includes" class="blurb" style="font-weight: 600;">Everything in {{ getPlanDef(p.includes).name }}, plus:</p>
            <ul>
              <li v-for="f in p.features" :key="f.text">{{ f.text }}<template v-if="f.soon"> (coming soon)</template></li>
            </ul>
            <template v-if="p.key === 'free'">
              <a
                v-if="setupLink.startsWith('http')"
                :href="setupLink"
                target="_blank"
                rel="noopener"
                class="btn btn-ghost"
                style="margin-top: auto;"
                @click="trackCtaClick('home_pricing_done_for_you')"
              >Send us your register</a>
              <NuxtLink
                v-else
                to="/register"
                class="btn btn-ghost"
                style="margin-top: auto;"
                @click="trackCtaClick('home_pricing_free')"
              >Start free</NuxtLink>
            </template>
            <NuxtLink
              v-else
              :to="`/register?plan=${p.key}`"
              class="btn"
              :class="p.key === 'autopilot' ? 'btn-accent' : 'btn-ghost'"
              style="margin-top: auto;"
              @click="trackCtaClick(`home_pricing_${p.key}`)"
            >Start {{ PLAN_TRIAL_DAYS }} days free</NuxtLink>
          </div>
        </div>
        <p class="addon-note" style="text-align: center;">
          Nothing is charged automatically: after the free trial you pay by UPI only if you want to keep the plan.
          More reminders than your plan includes? Each extra one is 20 paise.
        </p>
      </div>
    </section>

    <!-- ───────────────────── FAQ ───────────────────── -->
    <section id="faq" class="section" style="background: var(--paper);">
      <div class="wrap" data-scroll-reveal>
        <div class="sec-head">
          <div>
            <span class="eyebrow">Questions</span>
            <h2 style="margin-top: 16px;">Before you <em>send your register.</em></h2>
          </div>
          <p v-if="whatsappDisplay">Something else? Message us on WhatsApp at {{ whatsappDisplay }} and we'll answer there.</p>
          <p v-else-if="email">Something else? Email <a :href="`mailto:${email}`">{{ email }}</a> and we'll answer.</p>
        </div>
        <div class="faq-list">
          <div v-for="f in faqs" :key="f.question" class="faq-item">
            <h3 class="faq-q">{{ f.question }}</h3>
            <p>{{ f.answer }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ───────────────────── CTA panel ───────────────────── -->
    <section class="section">
      <div class="wrap">
        <div class="cta-panel" data-scroll-reveal>
          <div>
            <h2>
              Send a photo today. <br>
              <em>Start collecting tomorrow.</em>
            </h2>
          </div>
          <div class="right">
            <div class="ctas">
              <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="btn btn-accent" @click="trackCtaClick('home_cta_send_register')">
                <IcWhatsapp v-if="setupLink.startsWith('http')" :size="15" color="currentColor" /> Send us your register
              </a>
              <NuxtLink to="/register" class="btn btn-ghost" @click="trackCtaClick('home_cta_self_serve')">Set it up myself</NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { h } from "vue";
import type { FunctionalComponent, VNode } from "vue";

definePageMeta({ layout: "default" });

const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";
const { trackCtaClick } = useAnalytics();
const { whatsappDisplay, setupHref, email } = useSupport();

const setupMessage = "Hi MemberBook team, I want you to set up my register.\n\nBusiness name:\nType (gym / library / coaching):\nCity:\nNumber of members (approx):\n\nI'll send photos of the register / Excel sheet next.";
const setupLink = computed(() => setupHref(setupMessage));
const homeRef = ref<HTMLElement | null>(null);
const demoVideo = ref<HTMLVideoElement | null>(null);
const scrollRevealReady = ref(false);
let scrollRevealObserver: IntersectionObserver | undefined;

onMounted(async () => {
  const home = homeRef.value;
  if (!home) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Don't autoplay the demo for people who asked for less motion; the controls still work.
  if (prefersReducedMotion) demoVideo.value?.pause();

  if (prefersReducedMotion || !("IntersectionObserver" in window)) return;

  scrollRevealReady.value = true;
  await nextTick();

  scrollRevealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-visible");
      scrollRevealObserver?.unobserve(entry.target);
    }
  }, {
    threshold: 0.12,
    rootMargin: "0px 0px -12% 0px",
  });

  home.querySelectorAll<HTMLElement>("[data-scroll-reveal]").forEach(target => scrollRevealObserver?.observe(target));
});

onBeforeUnmount(() => {
  scrollRevealObserver?.disconnect();
});

/* ── Inline icon set (line-style, currentColor) ───────────────── */
type IconProps = { size?: number; color?: string };
const icon = (
  build: (p: IconProps) => VNode[],
  vb = "0 0 24 24",
  w = 1.7,
): FunctionalComponent<IconProps> => (p) =>
  h(
    "svg",
    {
      width: p.size ?? 18,
      height: p.size ?? 18,
      viewBox: vb,
      fill: "none",
      stroke: p.color ?? "currentColor",
      "stroke-width": w,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    },
    build(p),
  );

const IcUsers = icon(() => [
  h("circle", { cx: 9, cy: 8, r: 3.5 }),
  h("path", { d: "M2.5 19c.5-3 3.5-5 6.5-5s5.5 2 6.5 5" }),
  h("circle", { cx: 17, cy: 9, r: 2.5 }),
  h("path", { d: "M16 14.5c2.4.2 4.5 1.8 5.5 4" }),
]);
const IcRupee = icon(() => [h("path", { d: "M7 5h10M7 9h10M7 9c4 0 6 1.5 6 4s-2 4-6 4l8 6" })]);
const IcCheck = icon(() => [h("path", { d: "M5 12.5 10 17 19 7" })], "0 0 24 24", 3);
const IcPhone = icon(() => [h("path", { d: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z" })]);
const IcWhatsapp: FunctionalComponent<IconProps> = (p) =>
  h("svg", { width: p.size ?? 18, height: p.size ?? 18, viewBox: "0 0 24 24", fill: p.color ?? "currentColor" }, [
    h("path", { d: "M19.05 4.91A10 10 0 0 0 2.05 14.83l-1.4 5.16 5.28-1.39A10 10 0 1 0 19.05 4.9zm-7.04 15.37a8 8 0 0 1-4.06-1.11l-.29-.17-3.13.82.83-3.05-.19-.31a8 8 0 1 1 6.84 3.82zm4.39-6c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1-.37-1.92-1.18-.71-.63-1.18-1.41-1.32-1.65-.14-.24-.02-.37.1-.49.1-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.47-.4-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.51.58.18 1.1.16 1.52.1.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28z" }),
  ]);

/* ── Copy ───────────────────────────────────────────────────────────── */
const heroNotes = ["Free forever", "We set it up for you", "We chase the fees"];

const setupSteps = [
  { icon: IcPhone, title: "Send your register", text: "Photos, Excel or a typed list. Messy handwriting is fine." },
  { icon: IcUsers, title: "We load it, free", text: "Every member, plan and due date, usually within a working day." },
  { icon: IcRupee, title: "Collect on time", text: "See who is due each morning. Send a reminder with your UPI pay link in one tap." },
];

/* ── Pricing ──────────────────────────────────────────────────────────
 * The three plans come from shared/utils/plans.ts, the same catalog as the
 * in-app plan page (/dashboard/billing), so they never drift.
 */

const faqs: { question: string; answer: string }[] = [
  { question: "Is it really free?", answer: "Yes. The Free plan and the setup are free forever, with no card and no contract. Pay only if you want Autopilot (₹199 a month, we send your fee reminders) or Pro (₹499 a month, plus your website and Google review replies). Both start with 14 days free." },
  { question: "Can payments mark themselves as paid?", answer: "When a member pays your UPI ID from the reminder, the bank doesn't tell us, so the member taps \"I've paid\" and you confirm in one tap. If you connect your own Razorpay account (free), payments made through it mark themselves paid and renew the member on their own." },
  { question: "How long does setup take?", answer: "Usually one working day after we get your register. You get a login, check everything, and tell us anything to fix." },
  { question: "Do my members need to install anything?", answer: "No. They get WhatsApp messages and pay by UPI. The app is for you and your staff, on any phone or computer." },
  { question: "Is my data safe?", answer: "Only you and the staff you add can see it. We never share or sell your members' numbers, you can export your members and payments to Excel any time, and if you leave we delete your business within 30 days of your request." },
];

/* ── SEO ────────────────────────────────────────────────────────────── */
const seoTitle = "Free Gym, Library & Coaching Fee Software, Set Up for You | MemberBook";
const seoDescription = "Free forever software for Indian gyms, libraries and coaching centres. Send us your register and we load every member, plan and due date for you. See who to collect from every morning.";

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: appUrl,
  ogType: "website",
  ogVideo: `${appUrl}/brand/memberbook-cartoon.mp4`,
  twitterCard: "summary_large_image",
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
  twitterImage: `${appUrl}/og-image.png`,
});

useHead({
  link: [{ rel: "canonical", href: appUrl }],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "MemberBook",
        "url": appUrl,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web Browser",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "INR", "description": "Free forever, setup included" },
        "description": seoDescription,
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "VideoObject",
        "name": "MemberBook: stop chasing fees",
        "description": "A 22-second cartoon in Hindi with English captions: chasing members for fees every month, and how MemberBook shows who owes, sends WhatsApp reminders with UPI pay links and keeps library seats in one place.",
        "thumbnailUrl": `${appUrl}/brand/memberbook-cartoon-poster.webp`,
        "contentUrl": `${appUrl}/brand/memberbook-cartoon.mp4`,
        "uploadDate": "2026-12-18",
        "duration": "PT22S",
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faqs.map(faq => ({
          "@type": "Question",
          "name": faq.question,
          "acceptedAnswer": { "@type": "Answer", "text": faq.answer },
        })),
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "MemberBook",
        "url": appUrl,
        "logo": `${appUrl}/logo.png`,
        "sameAs": ["https://www.youtube.com/@MemberBook"],
        "description": "Free member and fee software, set up for you, for Indian gyms, libraries and coaching centres",
        "address": { "@type": "PostalAddress", "addressCountry": "IN" },
        "areaServed": { "@type": "Country", "name": "India" },
        "contactPoint": {
          "@type": "ContactPoint",
          "contactType": "customer support",
          "telephone": `+${config.public.supportWhatsappNumber}`,
          "availableLanguage": ["English", "Hindi"],
          "areaServed": "IN",
        },
      }),
    },
  ],
});
</script>
