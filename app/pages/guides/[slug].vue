<template>
  <div>
    <article class="py-12 px-4">
      <div class="max-w-3xl mx-auto">
        <nav class="text-sm text-slate-600 mb-6">
          <NuxtLink to="/" class="hover:text-primary-600">Home</NuxtLink>
          <span class="mx-2">/</span>
          <NuxtLink to="/guides" class="hover:text-primary-600">Guides</NuxtLink>
          <span class="mx-2">/</span>
          <span class="text-slate-800">{{ guide.title }}</span>
        </nav>

        <div class="text-sm text-primary-600 font-semibold mb-3 uppercase tracking-wide">{{ categoryLabel }}</div>
        <h1 class="text-3xl sm:text-4xl font-bold text-slate-800 mb-4 leading-tight">{{ guide.title }}</h1>
        <p class="text-sm text-slate-600 mb-8">Updated {{ updatedLabel }} · MemberBook</p>

        <!-- Short answer first, for readers and answer engines -->
        <div class="rounded-xl border border-primary-200 bg-primary-50 p-5 mb-10">
          <p class="text-sm font-semibold text-primary-700 mb-2">Short answer</p>
          <p class="text-lg text-slate-800 leading-relaxed">{{ guide.answer }}</p>
        </div>

        <!-- Free downloads (templates) -->
        <section v-if="guide.downloads" id="download" class="-mt-4 mb-10 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div class="flex flex-col gap-5 sm:flex-row">
            <a :href="guide.downloads.files[0]?.href" download class="mx-auto block w-40 shrink-0 sm:mx-0 sm:w-44">
              <img :src="guide.downloads.preview" :alt="guide.downloads.heading" width="794" height="1123" loading="lazy" class="w-full border border-slate-200 shadow-sm" style="border-radius: 6px">
            </a>
            <div class="min-w-0 flex-1">
              <h2 class="text-xl font-bold text-slate-800">{{ guide.downloads.heading }}</h2>
              <p class="mt-1 text-slate-600">{{ guide.downloads.text }}</p>
              <div class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  v-for="(f, i) in guide.downloads.files"
                  :key="f.href"
                  :href="f.href"
                  download
                  class="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors"
                  :class="i === 0 ? 'border-primary-600 bg-primary-600 text-white hover:bg-primary-700' : 'border-slate-300 text-slate-800 hover:bg-slate-50'"
                  @click="onDownload(f.kind)"
                >
                  <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" /></svg>
                  Download {{ f.label }}
                </a>
              </div>
              <p class="mt-3 text-sm text-slate-600">Free, no sign-up.{{ guide.downloads.files.some(f => f.kind === "pdf") ? " One A4 page." : "" }}</p>
              <NuxtLink v-if="guide.downloads.tool" :to="guide.downloads.tool.href" class="mt-3 flex items-center justify-between gap-3 rounded-xl bg-primary-50 px-3 py-2.5 text-sm font-semibold text-primary-800 hover:bg-primary-100">
                {{ guide.downloads.tool.label }}
                <span aria-hidden="true">→</span>
              </NuxtLink>
            </div>
          </div>
        </section>

        <!-- Early, small CTA: most readers leave before the bottom of the page -->
        <div class="-mt-6 mb-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p class="flex-1 min-w-[12rem] text-sm text-slate-700">
            <span class="font-semibold text-slate-800">MemberBook is free.</span> Send a photo of your register and we load it for you.
          </p>
          <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener" class="text-sm font-semibold text-primary-700 hover:underline">Send your register</a>
          <NuxtLink to="/register" class="text-sm font-semibold text-primary-700 hover:underline">Sign up free</NuxtLink>
        </div>

        <YouTubeVideo
          video-id="ULTf4xvi1yI"
          title="MemberBook: you run the place, we collect the fees"
          poster="/brand/memberbook-ad-poster.webp"
          caption="One minute: how MemberBook loads your register and collects fees on WhatsApp with UPI pay links."
        />

        <div class="guide-content" v-html="guide.content" />

        <section v-if="guide.faqs.length" class="mt-12">
          <h2 class="text-2xl font-bold text-slate-800 mb-6">Questions owners ask</h2>
          <div class="space-y-6">
            <div v-for="faq in guide.faqs" :key="faq.q">
              <h3 class="font-semibold text-slate-800 mb-2">{{ faq.q }}</h3>
              <p class="text-slate-600 leading-relaxed">{{ faq.a }}</p>
            </div>
          </div>
        </section>

        <div class="mt-12 rounded-xl bg-slate-50 border border-slate-200 p-6 text-center">
          <h2 class="text-xl font-bold text-slate-800 mb-2">Let us set it up for you, free</h2>
          <p class="text-slate-600 mb-5">Send a photo of your register. We load every member, plan and due date, and you see each morning who to collect from.</p>
          <div class="flex flex-wrap gap-3 justify-center">
            <a :href="setupLink" :target="setupLink.startsWith('http') ? '_blank' : undefined" rel="noopener">
              <AppButton>Send us your register</AppButton>
            </a>
            <NuxtLink to="/register">
              <AppButton variant="secondary">Set it up myself</AppButton>
            </NuxtLink>
          </div>
        </div>

        <section v-if="related.length" class="mt-12">
          <h2 class="text-xl font-bold text-slate-800 mb-4">Related guides</h2>
          <ul class="space-y-2">
            <li v-for="r in related" :key="r.slug">
              <NuxtLink :to="`/guides/${r.slug}`" class="text-primary-700 underline underline-offset-2 hover:text-primary-800">{{ r.title }}</NuxtLink>
            </li>
          </ul>
        </section>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { getGuide, guides, guideCategories } from "~/data/guides";

definePageMeta({ layout: "default" });

const route = useRoute();
const config = useRuntimeConfig();
const appUrl = config.public.appUrl || "https://memberbook.in";
const slug = route.params.slug as string;
const { trackCtaClick } = useAnalytics();

const found = getGuide(slug);
if (!found) {
  throw createError({ statusCode: 404, message: "Guide not found" });
}
const guide = found;

const categoryLabel = guideCategories[guide.category].label;
const updatedLabel = new Date(`${guide.updatedISO}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const related = (guide.related || []).map(s => guides.find(g => g.slug === s)).filter((g): g is NonNullable<typeof g> => !!g);

const { setupHref } = useSupport();
const setupLink = computed(() => setupHref(`Hi MemberBook team, I read "${guide.title}" and want you to set up my register.\n\nBusiness name:\nCity:\nNumber of members (approx):`));

const pageUrl = `${appUrl}/guides/${slug}`;

function onDownload(kind: "pdf" | "word" | "excel") {
  if (slug === "gym-membership-form-format") trackFormToolEvent(kind === "pdf" ? "blank_pdf" : "blank_word");
  else trackCtaClick(`download_${slug}_${kind}`);
}

useSeoMeta({
  title: guide.metaTitle,
  description: guide.description,
  ogTitle: guide.metaTitle,
  ogDescription: guide.description,
  ogImage: `${appUrl}/og-image.png`,
  ogUrl: pageUrl,
  ogType: "article",
  twitterCard: "summary_large_image",
  twitterTitle: guide.metaTitle,
  twitterDescription: guide.description,
  twitterImage: `${appUrl}/og-image.png`,
});

const scripts: { type: string; innerHTML: string }[] = [
  {
    type: "application/ld+json",
    innerHTML: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "VideoObject",
      "name": "MemberBook: you run the place, we collect the fees",
      "description": "A one-minute look at the monthly fee chase in gyms, libraries and coaching centres, and how MemberBook loads your register and collects fees with WhatsApp reminders and UPI pay links.",
      "thumbnailUrl": `${appUrl}/brand/memberbook-ad-poster.webp`,
      "contentUrl": `${appUrl}/brand/memberbook-ad.mp4`,
      "embedUrl": "https://www.youtube.com/embed/ULTf4xvi1yI",
      "uploadDate": "2026-11-12",
      "duration": "PT58S",
    }),
  },
  {
    type: "application/ld+json",
    innerHTML: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": guide.title,
      "description": guide.description,
      "datePublished": guide.publishedISO,
      "dateModified": guide.updatedISO,
      "author": { "@type": "Organization", "name": "MemberBook", "url": appUrl },
      "publisher": {
        "@type": "Organization",
        "name": "MemberBook",
        "logo": { "@type": "ImageObject", "url": `${appUrl}/logo.png` },
      },
      "mainEntityOfPage": { "@type": "WebPage", "@id": pageUrl },
      "image": `${appUrl}/og-image.png`,
      "inLanguage": "en-IN",
    }),
  },
  {
    type: "application/ld+json",
    innerHTML: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": appUrl },
        { "@type": "ListItem", "position": 2, "name": "Guides", "item": `${appUrl}/guides` },
        { "@type": "ListItem", "position": 3, "name": guide.title, "item": pageUrl },
      ],
    }),
  },
];

if (guide.faqs.length) {
  scripts.push({
    type: "application/ld+json",
    innerHTML: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": guide.faqs.map(f => ({
        "@type": "Question",
        "name": f.q,
        "acceptedAnswer": { "@type": "Answer", "text": f.a },
      })),
    }),
  });
}

useHead({
  link: [{ rel: "canonical", href: pageUrl }],
  script: scripts,
});
</script>

<style scoped>
.guide-content :deep(h2) {
  font-size: 1.5rem;
  font-weight: 700;
  color: #1e293b; /* slate-800 */
  margin-top: 2.5rem;
  margin-bottom: 1rem;
  line-height: 1.3;
}

.guide-content :deep(h3) {
  font-size: 1.15rem;
  font-weight: 600;
  color: #334155; /* slate-700 */
  margin-top: 1.75rem;
  margin-bottom: 0.75rem;
}

.guide-content :deep(p) {
  color: #475569; /* slate-600 */
  line-height: 1.8;
  margin-bottom: 1.25rem;
}

.guide-content :deep(ul),
.guide-content :deep(ol) {
  padding-left: 1.5rem;
  margin-bottom: 1.25rem;
}

.guide-content :deep(ul) { list-style-type: disc; }
.guide-content :deep(ol) { list-style-type: decimal; }

.guide-content :deep(li) {
  color: #475569; /* slate-600 */
  line-height: 1.8;
  margin-bottom: 0.5rem;
}

.guide-content :deep(strong) {
  color: #1e293b; /* slate-800 */
  font-weight: 600;
}

.guide-content :deep(a) {
  color: var(--color-primary-700, #1d4ed8);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.guide-content :deep(table) {
  display: block;
  overflow-x: auto;
  width: 100%;
  border-collapse: collapse;
  margin: 1.5rem 0;
  font-size: 0.95rem;
}

.guide-content :deep(th),
.guide-content :deep(td) {
  border: 1px solid #e2e8f0; /* slate-200 */
  padding: 0.6rem 0.75rem;
  text-align: left;
  vertical-align: top;
  color: #334155; /* slate-700 */
}

.guide-content :deep(th) {
  background: #f8fafc; /* slate-50 */
  font-weight: 600;
  color: #1e293b; /* slate-800 */
}

.guide-content :deep(.template) {
  background: #f8fafc; /* slate-50 */
  border: 1px solid #e2e8f0; /* slate-200 */
  border-radius: 0.75rem;
  padding: 1rem 1.25rem;
  margin: 0.75rem 0 1.5rem;
  white-space: pre-line;
  color: #1e293b; /* slate-800 */
  line-height: 1.7;
}
</style>
