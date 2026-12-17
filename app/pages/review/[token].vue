<template>
  <div class="min-h-screen bg-slate-50 px-4 py-5 sm:py-10">
    <div class="mx-auto w-full max-w-md">
      <div v-if="error || !data" class="rounded-3xl border border-slate-200 bg-white p-6 text-center">
        <h1 class="text-lg font-semibold text-slate-800">This review link doesn't work any more</h1>
        <p class="mt-2 text-sm text-slate-600">Please ask at the front desk for the new one. Thank you!</p>
      </div>

      <template v-else>
        <p v-if="preview" class="mb-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Preview: this is what your customers see after scanning the poster. Nothing you do here is counted.
        </p>

        <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div class="bg-primary-600 px-5 py-5 text-white">
            <p class="text-sm opacity-90">{{ T.kicker }}</p>
            <h1 class="text-2xl font-bold leading-tight">{{ data.name }}</h1>
          </div>

          <div class="space-y-6 p-5">
            <!-- Language -->
            <div class="flex gap-1.5" role="group" aria-label="Language">
              <button
                v-for="l in REVIEW_LANGS"
                :key="l"
                type="button"
                :aria-pressed="lang === l"
                :class="pill(lang === l)"
                @click="setLang(l)"
              >
                {{ REVIEW_LANG_LABELS[l] }}
              </button>
            </div>

            <template v-if="!suggestions.length">
              <section>
                <h2 class="text-base font-bold text-slate-800">{{ T.liked }}</h2>
                <p class="mt-0.5 text-sm text-slate-600">{{ T.likedHint }}</p>
                <div class="mt-3 flex flex-wrap gap-2">
                  <button
                    v-for="c in data.chips"
                    :key="c"
                    type="button"
                    :aria-pressed="liked.includes(c)"
                    :class="chip(liked.includes(c))"
                    @click="toggle(c)"
                  >
                    <span v-if="liked.includes(c)" aria-hidden="true">✓ </span>{{ c }}
                  </button>
                </div>
              </section>

              <label class="block">
                <span class="text-sm font-semibold text-slate-700">{{ T.note }}</span>
                <textarea
                  v-model="note"
                  rows="2"
                  :maxlength="MAX_NOTE_LENGTH"
                  :placeholder="T.notePlaceholder"
                  class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-800 placeholder-slate-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
                />
              </label>

              <p v-if="problem" class="text-sm text-red-700">{{ problem }}</p>

              <AppButton class="w-full" size="lg" :loading="writing" @click="write">
                {{ writing ? T.writing : T.write }}
              </AppButton>
            </template>

            <!-- Drafts -->
            <template v-else>
              <section>
                <h2 class="text-base font-bold text-slate-800">{{ T.pick }}</h2>
                <div class="mt-3 space-y-2">
                  <button
                    v-for="(s, i) in suggestions"
                    :key="i"
                    type="button"
                    :aria-pressed="picked === i"
                    class="block w-full rounded-2xl border p-3 text-left text-[15px] leading-snug transition"
                    :class="picked === i ? 'border-primary-500 bg-primary-50 text-slate-800 ring-2 ring-primary-200' : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'"
                    @click="pick(i)"
                  >
                    {{ s }}
                  </button>
                </div>
              </section>

              <label class="block">
                <span class="text-sm font-semibold text-slate-700">{{ T.yours }}</span>
                <textarea
                  ref="reviewBox"
                  v-model="review"
                  rows="5"
                  maxlength="1500"
                  class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-800 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
                />
                <span class="mt-1 block text-xs text-slate-600">{{ T.editHint }}</span>
              </label>

              <ol class="space-y-1 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">
                <li>1. {{ T.step1 }}</li>
                <li>2. {{ T.step2 }}</li>
                <li>3. {{ T.step3 }}</li>
              </ol>

              <AppButton class="w-full" size="lg" :disabled="!review.trim()" @click="copyAndGo">
                {{ copied ? T.copied : T.copyGo }}
              </AppButton>

              <button type="button" class="w-full text-center text-sm font-semibold text-primary-700 hover:underline" @click="again">
                {{ T.again }}
              </button>
            </template>

            <p class="border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
              {{ T.own }}
              <a :href="data.googleReviewUrl" class="font-semibold text-primary-700 hover:underline" rel="noopener" @click="track('own')">{{ T.ownLink }}</a>
            </p>
          </div>
        </div>

        <p class="mt-4 px-2 text-center text-xs text-slate-600">
          {{ T.honest }}
        </p>
        <p class="mt-3 text-center text-xs text-slate-500">
          <a href="https://memberbook.in/?utm_source=review_helper" target="_blank" rel="noopener" class="hover:underline">Made with MemberBook</a>
        </p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { MAX_NOTE_LENGTH, REVIEW_LANG_LABELS, REVIEW_LANGS, type ReviewHelperAction, type ReviewLang } from "~~/shared/utils/review-helper";

definePageMeta({ layout: false });

const route = useRoute();
const token = String(route.params.token || "");
const preview = route.query.preview === "1";

const { data, error } = await useFetch<{ name: string; type: string; googleReviewUrl: string; helperOn: boolean; chips: string[] }>(
  `/api/review/${token}`,
  { key: `review-helper-${token}` },
);

useHead({
  title: () => (data.value ? `Review ${data.value.name} on Google` : "Google review"),
  meta: [{ name: "robots", content: "noindex" }],
  htmlAttrs: { lang: "en" },
});

const TEXT = {
  en: {
    kicker: "Share your experience on Google",
    liked: "What did you like?",
    likedHint: "Tap all that fit. We'll turn them into a short review for you.",
    note: "Anything else? (optional)",
    notePlaceholder: "In your own words, good or bad",
    write: "Write it for me",
    writing: "Writing...",
    pick: "Pick one. You can change anything.",
    yours: "Your review",
    editHint: "Make it yours: add or remove anything so it says what you really think.",
    step1: "Tap the button below. Your review is copied.",
    step2: "On Google, tap the stars you want to give.",
    step3: "Press and hold the text box, tap Paste, then Post.",
    copyGo: "Copy and open Google",
    copied: "Copied! Opening Google...",
    again: "Pick different things",
    own: "Rather write it yourself?",
    ownLink: "Go to Google",
    honest: "These are only suggestions from what you tapped. Post only what's true for you.",
    pickOne: "Tap at least one thing you liked, or write a few words.",
    busy: "Too many tries right now. Please write your own on Google.",
    failed: "Couldn't write it just now. Please try again.",
  },
  hinglish: {
    kicker: "Google par apna experience share karein",
    liked: "Aapko kya accha laga?",
    likedHint: "Jo sahi lage sab tap karein. Hum chhota sa review bana denge.",
    note: "Kuch aur? (optional)",
    notePlaceholder: "Apne shabdon mein, accha ya bura",
    write: "Mere liye likho",
    writing: "Likh rahe hain...",
    pick: "Ek chuniye. Kuch bhi badal sakte hain.",
    yours: "Aapka review",
    editHint: "Apne hisaab se badlein, taaki wahi likha ho jo aap sach mein sochte hain.",
    step1: "Neeche button dabayein. Review copy ho jayega.",
    step2: "Google par jitne stars dena chahein, tap karein.",
    step3: "Text box ko dabake rakhein, Paste karein, phir Post.",
    copyGo: "Copy karke Google kholein",
    copied: "Copy ho gaya! Google khul raha hai...",
    again: "Dusri cheezein chunein",
    own: "Khud likhna chahte hain?",
    ownLink: "Google par jayein",
    honest: "Ye sirf sujhav hain, jo aapne tap kiya usse bane. Wahi post karein jo aapke liye sach hai.",
    pickOne: "Kam se kam ek cheez tap karein, ya kuch shabd likhein.",
    busy: "Abhi bahut try ho gaye. Google par khud likh dijiye.",
    failed: "Abhi likh nahi paaye. Phir se try karein.",
  },
  hi: {
    kicker: "Google पर अपना अनुभव बताइए",
    liked: "आपको क्या अच्छा लगा?",
    likedHint: "जो सही लगे सब पर टैप करें। हम छोटा सा रिव्यू बना देंगे।",
    note: "कुछ और? (ज़रूरी नहीं)",
    notePlaceholder: "अपने शब्दों में, अच्छा या बुरा",
    write: "मेरे लिए लिखो",
    writing: "लिख रहे हैं...",
    pick: "एक चुनिए। कुछ भी बदल सकते हैं।",
    yours: "आपका रिव्यू",
    editHint: "अपने हिसाब से बदलें, ताकि वही लिखा हो जो आप सच में सोचते हैं।",
    step1: "नीचे बटन दबाएँ। रिव्यू कॉपी हो जाएगा।",
    step2: "Google पर जितने स्टार देना चाहें, टैप करें।",
    step3: "टेक्स्ट बॉक्स को दबाकर रखें, Paste करें, फिर Post।",
    copyGo: "कॉपी करके Google खोलें",
    copied: "कॉपी हो गया! Google खुल रहा है...",
    again: "दूसरी चीज़ें चुनें",
    own: "खुद लिखना चाहते हैं?",
    ownLink: "Google पर जाएँ",
    honest: "ये सिर्फ़ सुझाव हैं, जो आपने टैप किया उससे बने। वही पोस्ट करें जो आपके लिए सच है।",
    pickOne: "कम से कम एक चीज़ टैप करें, या कुछ शब्द लिखें।",
    busy: "अभी बहुत कोशिशें हो गईं। Google पर खुद लिख दीजिए।",
    failed: "अभी लिख नहीं पाए। फिर से कोशिश करें।",
  },
} satisfies Record<ReviewLang, Record<string, string>>;

const lang = ref<ReviewLang>("en");
const T = computed(() => TEXT[lang.value]);
const liked = ref<string[]>([]);
const note = ref("");
const writing = ref(false);
const problem = ref("");
const suggestions = ref<string[]>([]);
const picked = ref<number | null>(null);
const review = ref("");
const copied = ref(false);
const reviewBox = ref<HTMLTextAreaElement | null>(null);

onMounted(() => {
  if (/^hi\b/i.test(navigator.language || "")) lang.value = "hi";
});

function pill(on: boolean) {
  return [
    "rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
    on ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200",
  ];
}
function chip(on: boolean) {
  return [
    "rounded-full border px-3.5 py-2 text-sm font-semibold transition",
    on ? "border-primary-600 bg-primary-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400",
  ];
}

function toggle(c: string) {
  liked.value = liked.value.includes(c) ? liked.value.filter(x => x !== c) : [...liked.value, c];
  problem.value = "";
}

function setLang(l: ReviewLang) {
  if (lang.value === l) return;
  lang.value = l;
  // Drafts already written are in the old language: write again in the new one.
  if (suggestions.value.length) write();
}

async function write() {
  if (!liked.value.length && !note.value.trim()) {
    problem.value = T.value.pickOne;
    return;
  }
  writing.value = true;
  problem.value = "";
  try {
    const res = await $fetch<{ suggestions: string[] }>(`/api/review/${token}/suggest`, {
      method: "POST",
      body: { liked: liked.value, note: note.value, lang: lang.value, preview },
    });
    suggestions.value = res.suggestions;
    pick(1 < res.suggestions.length ? 1 : 0);
    await nextTick();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  catch (e: unknown) {
    const status = (e as { statusCode?: number })?.statusCode;
    suggestions.value = [];
    problem.value = status === 429 ? T.value.busy : status === 400 ? T.value.pickOne : T.value.failed;
  }
  finally {
    writing.value = false;
  }
}

function pick(i: number) {
  picked.value = i;
  review.value = suggestions.value[i] ?? "";
}

function again() {
  suggestions.value = [];
  picked.value = null;
  review.value = "";
  copied.value = false;
}

function track(action: ReviewHelperAction) {
  if (preview) return;
  try {
    navigator.sendBeacon?.(`/api/review/${token}/event`, JSON.stringify({ action }));
  }
  catch {
    // ignore
  }
}

async function copyAndGo() {
  const text = review.value.trim();
  if (!text) return;
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  }
  catch {
    // Older phones: copy from the selected text box.
    const box = reviewBox.value;
    if (box) {
      box.select();
      ok = document.execCommand("copy");
    }
  }
  if (ok) track("copy");
  track("google");
  copied.value = true;
  setTimeout(() => {
    window.location.href = data.value!.googleReviewUrl;
  }, 700);
}
</script>
