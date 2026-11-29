<template>
  <div class="min-h-screen bg-slate-50">
    <div v-if="error || !bot" class="mx-auto max-w-md px-4 py-16 text-center">
      <h1 class="text-xl font-semibold text-slate-800">This demo isn't available</h1>
      <p class="mt-2 text-sm text-slate-600">The link may be old. Write to support@memberbook.in and we'll send a fresh one.</p>
    </div>

    <!-- ?card=1: just the phone, sized for a screenshot (email/social creative). -->
    <div v-else-if="card" class="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-700 to-primary-900 p-8">
      <div class="w-[360px]">
        <p class="mb-4 text-center text-lg font-bold leading-snug text-white">Your WhatsApp front desk is ready</p>
        <FrontDeskChatMock :business-name="bot.businessName" :samples="bot.samples" />
        <p class="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-white/90">
          <BrandMark :size="20" /> Built by MemberBook
        </p>
      </div>
    </div>

    <template v-else>
      <header class="bg-primary-700 px-4 pb-24 pt-6 text-white">
        <div class="mx-auto max-w-3xl">
          <a href="https://memberbook.in/?utm_source=front-desk-demo&utm_medium=referral&utm_campaign=front-desk" class="inline-flex items-center gap-2 text-sm font-semibold text-white/90">
            <BrandMark :size="22" /> MemberBook
          </a>
          <p class="mt-6 text-sm font-medium uppercase tracking-wide text-primary-100">Made for {{ bot.businessName }}{{ bot.city ? `, ${bot.city}` : "" }}</p>
          <h1 class="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">Your WhatsApp front desk is ready. Try it.</h1>
          <p class="mt-3 max-w-xl text-base text-primary-50">
            We read your website and set up an AI assistant that answers {{ who }} on WhatsApp, day and night, in Hindi, English or Hinglish.
          </p>
        </div>
      </header>

      <main class="mx-auto -mt-16 max-w-3xl px-4 pb-12">
        <div class="grid items-start gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
          <FrontDeskChatMock :business-name="bot.businessName" :samples="bot.samples" />

          <div class="space-y-4">
            <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 class="text-lg font-bold text-slate-800">Message it like a {{ bot.businessType === "library" ? "student" : "parent" }} would</h2>
              <p class="mt-1 text-sm text-slate-600">It opens WhatsApp with a message ready. Ask anything, for example {{ examples }}.</p>
              <a :href="bot.waLink" class="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-base font-bold text-white shadow-sm hover:bg-[#1EBE5A]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 1.9 17.7L.5 23.5l6-1.6a11.8 11.8 0 0 0 14-18.4zM12 21.3a9.6 9.6 0 0 1-4.9-1.3l-.4-.2-3.6.9 1-3.5-.2-.4A9.6 9.6 0 1 1 12 21.3zm5.3-7.2c-.3-.1-1.7-.8-2-.9s-.5-.1-.7.1-.8 1-1 1.2-.4.2-.7.1a7.9 7.9 0 0 1-3.9-3.4c-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.1 1.1 0 0 0-.8.4 3.4 3.4 0 0 0-1 2.5 5.9 5.9 0 0 0 1.2 3.1 13.5 13.5 0 0 0 5.2 4.6c1.9.8 2.7.9 3.6.7a3.1 3.1 0 0 0 2-1.4 2.5 2.5 0 0 0 .2-1.4c-.1-.1-.3-.2-.6-.3z" /></svg>
                Chat with your assistant
              </a>
              <p class="mt-2 text-center text-xs text-slate-600">Opens WhatsApp. Messages go to MemberBook's number during the demo.</p>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 class="text-lg font-bold text-slate-800">What it does</h2>
              <ul class="mt-3 space-y-3 text-sm text-slate-700">
                <li class="flex gap-3"><span class="mt-0.5 text-primary-600" aria-hidden="true">✓</span><span><b class="text-slate-800">Answers every enquiry in seconds:</b> {{ bot.businessType === "library" ? "shifts, fees, seats, timings and facilities" : "courses, fees, batch timings and admission" }}, even at 11 PM.</span></li>
                <li class="flex gap-3"><span class="mt-0.5 text-primary-600" aria-hidden="true">✓</span><span><b class="text-slate-800">Only says what you told it.</b> If it doesn't know, it says your team will reply. It never makes up a fee or a promise.</span></li>
                <li class="flex gap-3"><span class="mt-0.5 text-primary-600" aria-hidden="true">✓</span><span><b class="text-slate-800">Saves every enquiry for you:</b> name, phone, and what they asked about, so no admission slips away.</span></li>
              </ul>
            </section>

            <section class="rounded-2xl border border-primary-200 bg-primary-50 p-5">
              <h2 class="text-base font-bold text-slate-800">Make it yours</h2>
              <p class="mt-1 text-sm text-slate-700">
                Send us your fees and {{ bot.businessType === "library" ? "shift" : "batch" }} timings and it will answer those too. Later it can run on your own WhatsApp number.
                Just reply to our email, or write to <a href="mailto:support@memberbook.in" class="font-semibold text-primary-700 underline">support@memberbook.in</a>.
              </p>
            </section>
          </div>
        </div>
        <p class="mt-10 text-center text-xs text-slate-600">
          Built by <a href="https://memberbook.in/?utm_source=front-desk-demo&utm_medium=referral&utm_campaign=front-desk" class="font-semibold text-primary-700">MemberBook</a>, the app for coaching centres, libraries and gyms.
        </p>
      </main>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: false });

const route = useRoute();
const code = String(route.params.code).toUpperCase();
const card = computed(() => route.query.card === "1");

interface DemoBot {
  code: string;
  businessName: string;
  businessType: "coaching" | "library";
  city: string;
  topics: string[];
  samples: { q: string; a: string }[];
  waLink: string;
}
const { data: bot, error } = await useFetch<DemoBot>(`/api/front-desk/${code}`);
if (import.meta.server && error.value) {
  const reqEvent = useRequestEvent();
  if (reqEvent) setResponseStatus(reqEvent, 404);
}

const who = computed(() => (bot.value?.businessType === "library" ? "students asking about seats" : "students and parents"));
const examples = computed(() => (bot.value?.businessType === "library"
  ? "\"Full day ka fees kitna hai?\" or \"Is it AC?\""
  : "\"12th ka batch kab se hai?\" or \"Demo class milegi?\""));

useHead(() => ({
  title: bot.value ? `${bot.value.businessName}: your WhatsApp front desk` : "Demo",
  titleTemplate: null,
  meta: [{ name: "robots", content: "noindex" }],
}));
</script>
