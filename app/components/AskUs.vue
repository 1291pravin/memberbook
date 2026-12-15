<template>
  <div>
    <button
      type="button"
      class="fixed bottom-24 right-4 z-30 flex items-center gap-2 rounded-full bg-slate-800 text-sm font-bold text-white shadow-lg shadow-black/20 transition-all hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-slate-800 focus:ring-offset-2 lg:bottom-6 lg:py-3 lg:pl-3.5 lg:pr-4"
      :class="compact ? 'p-3' : 'py-3 pl-3.5 pr-4'"
      aria-haspopup="dialog"
      aria-label="Ask us"
      data-testid="ask-us-button"
      @click="openPanel"
    >
      <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
      <span :class="compact ? 'sr-only lg:not-sr-only' : ''">Ask us</span>
      <span v-if="unread" class="h-2.5 w-2.5 rounded-full bg-accent-500" aria-label="New answer" />
    </button>

    <Teleport to="body">
      <Transition enter-active-class="transition-opacity duration-200" enter-from-class="opacity-0" leave-active-class="transition-opacity duration-150" leave-to-class="opacity-0">
        <div v-if="open" class="fixed inset-0 z-50 bg-slate-900/45" @click="open = false" />
      </Transition>
      <Transition enter-active-class="transition-transform duration-200" enter-from-class="translate-y-full" leave-active-class="transition-transform duration-150" leave-to-class="translate-y-full">
        <div
          v-if="open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ask-us-title"
          class="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-[26px] bg-white px-4 pb-4 pt-2.5 shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[400px] sm:rounded-[26px]"
          data-testid="ask-us-panel"
        >
          <div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 id="ask-us-title" class="text-lg font-extrabold text-slate-800">Ask us anything</h2>
              <p class="text-[13px] text-slate-600">We usually answer in a few minutes. The answer also goes to your email.</p>
            </div>
            <button type="button" class="rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label="Close" @click="open = false">
              <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>

          <div ref="list" class="mt-3 min-h-[160px] flex-1 space-y-2.5 overflow-y-auto pb-1" aria-live="polite">
            <p v-if="!messages.length" class="rounded-2xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
              Stuck, or not sure how something works? Type your question about {{ currentOrg?.name || "your business" }} and we'll look at your account and answer here.
            </p>
            <template v-for="m in messages" :key="m.id">
              <div v-if="m.from === 'you'" class="ml-auto max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-md bg-primary-600 px-3 py-2 text-[15px] leading-relaxed text-white">{{ m.text }}</div>
              <div v-else>
                <p class="mb-1 ml-0.5 text-xs font-bold text-slate-600">MemberBook</p>
                <!-- eslint-disable-next-line vue/no-v-html -->
                <div class="max-w-[90%] whitespace-pre-line rounded-2xl rounded-bl-md border border-primary-100 bg-primary-50 px-3 py-2 text-[15px] leading-relaxed text-slate-800" v-html="answerHtml(m.text)" />
              </div>
            </template>
            <p v-if="waiting" class="text-[13px] font-semibold text-slate-600">Looking at your account… you can close this, the answer will be here and in your email.</p>
          </div>

          <form class="mt-3 flex items-end gap-2" @submit.prevent="send">
            <label for="ask-us-text" class="sr-only">Your question</label>
            <textarea
              id="ask-us-text"
              v-model="text"
              rows="2"
              maxlength="1500"
              class="max-h-32 min-h-[48px] flex-1 resize-none rounded-2xl border-[1.5px] border-slate-300 px-3 py-2.5 text-[15px] text-slate-800 placeholder-slate-500 focus:border-primary-600 focus:outline-none"
              placeholder="Type your question…"
              @keydown.enter.exact.prevent="send"
            />
            <button type="submit" class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-600 text-white disabled:opacity-50" :disabled="!text.trim() || sendingQ" aria-label="Send">
              <svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5l2.5 7L15 12l-9.5 1.5z" /></svg>
            </button>
          </form>
          <p v-if="error" class="mt-2 text-sm text-danger-600">{{ error }}</p>
          <a v-if="waLink" :href="waLink" target="_blank" rel="noopener" class="mt-2 text-center text-[13px] font-semibold text-slate-600 underline underline-offset-2">Prefer WhatsApp? Message us there</a>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
interface Msg { id: number; from: "you" | "memberbook"; text: string; at: string }

const { currentOrg, orgId } = useOrg();
const { whatsappLink, helpMessage } = useSupport();
const { trackFunnelStep } = useAnalytics();
const waLink = computed(() => whatsappLink(helpMessage(currentOrg.value?.name, currentOrg.value?.slug)));

const open = ref(false);
const messages = ref<Msg[]>([]);
const waiting = ref(false);
const text = ref("");
const sendingQ = ref(false);
const error = ref("");
const unread = ref(false);
const list = ref<HTMLElement | null>(null);
let timer: ReturnType<typeof setTimeout> | null = null;
let pollsLeft = 0;
const SEEN_KEY = "mb_ask_seen";

async function refresh() {
  if (!orgId.value) return;
  const res = await $fetch<{ messages: Msg[]; waiting: boolean }>(`/api/orgs/${orgId.value}/ask`).catch(() => null);
  if (!res) return;
  const before = messages.value.length;
  messages.value = res.messages;
  waiting.value = res.waiting;
  const lastAnswer = [...res.messages].reverse().find(m => m.from === "memberbook");
  if (lastAnswer) {
    if (open.value) localStorage.setItem(SEEN_KEY, String(lastAnswer.id));
    else unread.value = Number(localStorage.getItem(SEEN_KEY) || 0) < lastAnswer.id;
  }
  if (res.messages.length !== before) scrollDown();
}

function scrollDown() {
  nextTick(() => list.value?.scrollTo({ top: list.value.scrollHeight }));
}

/** While an answer is pending, check every 5 s for up to 15 minutes. */
function poll() {
  if (timer) clearTimeout(timer);
  if (!waiting.value || pollsLeft <= 0) return;
  pollsLeft--;
  timer = setTimeout(async () => {
    await refresh();
    poll();
  }, 5000);
}

async function openPanel() {
  open.value = true;
  unread.value = false;
  trackFunnelStep("ask_us_opened", {});
  await refresh();
  scrollDown();
  pollsLeft = 180;
  poll();
}

async function send() {
  const q = text.value.trim();
  if (!q || sendingQ.value || !orgId.value) return;
  error.value = "";
  sendingQ.value = true;
  try {
    const res = await $fetch<{ messages: Msg[]; waiting: boolean }>(`/api/orgs/${orgId.value}/ask`, { method: "POST", body: { text: q } });
    text.value = "";
    messages.value = res.messages;
    waiting.value = res.waiting;
    scrollDown();
    trackFunnelStep("ask_us_sent", {});
    pollsLeft = 180;
    poll();
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    error.value = err.data?.statusMessage || "Couldn't send. Please try again.";
  }
  finally {
    sendingQ.value = false;
  }
}

// A quiet check on load, so a new answer shows a dot on the button.
onMounted(() => {
  setTimeout(refresh, 1500);
  window.addEventListener("scroll", onScroll, { passive: true });
});
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  window.removeEventListener("scroll", onScroll);
});

// On a phone the full "Ask us" pill covers buttons in the page; once the owner scrolls it shrinks to an icon.
const compact = ref(false);
function onScroll() {
  compact.value = window.scrollY > 60;
}

/** Our answers: escaped text, with [label](url) links to memberbook.in or wa.me only. */
function answerHtml(s: string) {
  const esc = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return esc
    .replace(/\[([^\]\n]{1,80})\]\((https:\/\/(?:memberbook\.in|wa\.me)\/[^\s)]*)\)/g, '<a href="$2" class="font-semibold text-primary-700 underline" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https:\/\/memberbook\.in\/[^\s)<]*)/g, '$1<a href="$2" class="font-semibold text-primary-700 underline" target="_blank" rel="noopener">$2</a>');
}
</script>
