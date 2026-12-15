<template>
  <div class="mx-auto max-w-3xl space-y-5 p-4 lg:p-6">
    <div>
      <h1 class="text-2xl font-bold text-slate-800">WhatsApp assistant</h1>
      <p class="mt-1 text-sm text-slate-600">
        It answers enquiries on WhatsApp day and night from your plans and the facts below, asks people who want to visit
        when they'd like to come, and passes anything it doesn't know to you. Every chat lands in your Enquiries.
      </p>
    </div>

    <div v-if="!data" class="h-64 animate-pulse rounded-3xl bg-slate-100" />

    <template v-else>
      <!-- Live -->
      <AppCard v-if="live">
        <div class="flex items-start gap-3">
          <span class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-success-500" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <p class="text-base font-semibold text-slate-800">Your assistant is answering on WhatsApp</p>
            <p class="mt-1 text-sm text-slate-600">
              Share this link or QR code anywhere people find you: Instagram bio, Google profile, posters, your website.
              When someone taps it, WhatsApp opens a chat and your assistant replies in seconds.
            </p>
          </div>
        </div>
        <div class="mt-4 grid gap-4 sm:grid-cols-[160px_1fr] sm:items-center">
          <!-- eslint-disable-next-line vue/no-v-html -- SVG made by uqr from our own link -->
          <div class="mx-auto w-40 rounded-xl border border-slate-200 bg-white p-2" v-html="qr" />
          <div class="min-w-0">
            <p class="break-all rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{{ data.assistant!.link }}</p>
            <div class="-ml-2.5 mt-2 flex flex-wrap gap-1">
              <AppAction :icon="copied ? 'check' : 'copy'" @click="copy">{{ copied ? 'Copied' : 'Copy link' }}</AppAction>
              <AppAction icon="whatsapp" tone="whatsapp" :href="shareLink" external>Share</AppAction>
              <AppAction icon="eye" :href="data.assistant!.link" external>Try it on WhatsApp</AppAction>
            </div>
          </div>
        </div>
        <div class="mt-4 grid grid-cols-3 gap-2 text-center">
          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xl font-bold text-slate-800">{{ data.stats.enquiries }}</p>
            <p class="text-xs text-slate-600">Enquiries</p>
          </div>
          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xl font-bold text-slate-800">{{ data.stats.visits }}</p>
            <p class="text-xs text-slate-600">Want to visit</p>
          </div>
          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xl font-bold text-slate-800">{{ data.stats.handoffs }}</p>
            <p class="text-xs text-slate-600">Passed to you</p>
          </div>
        </div>
        <div class="-ml-2.5 mt-3 flex flex-wrap gap-1">
          <AppAction icon="eye" to="/dashboard/inquiries">See enquiries</AppAction>
          <AppAction v-if="isOwner" icon="pause" tone="slate" :loading="switching" @click="setStatus('off')">Switch off</AppAction>
        </div>
        <p class="mt-3 text-xs text-slate-600">
          Replies come from MemberBook's WhatsApp number, with your business name in the chat. We email you when
          someone new writes, asks to visit, or asks something only you can answer.
        </p>
      </AppCard>

      <ProPlanCard v-else-if="!data.active" title="Your WhatsApp assistant comes with the Pro plan" />

      <!-- 1. What it knows from MemberBook -->
      <AppCard title="1. What it already knows">
        <p class="text-sm text-slate-600">From your MemberBook account. Change these and the assistant changes too.</p>
        <ul class="mt-3 space-y-2 text-sm">
          <li class="flex gap-2">
            <span class="text-success-700" aria-hidden="true">✓</span>
            <span class="text-slate-800">{{ data.business.name }}</span>
          </li>
          <li class="flex gap-2">
            <span :class="data.plans.length ? 'text-success-700' : 'text-warning-700'" aria-hidden="true">{{ data.plans.length ? '✓' : '!' }}</span>
            <span v-if="data.plans.length" class="text-slate-800">
              Fees: {{ data.plans.map(p => `${p.name} ${p.text}`).join(' · ') }}
              <NuxtLink to="/dashboard/plans" class="ml-1 font-medium text-primary-700 underline">Edit</NuxtLink>
            </span>
            <span v-else class="text-slate-700">No plans with a price yet, so it can't tell people your fees. <NuxtLink to="/dashboard/plans" class="font-medium text-primary-700 underline">Add plans</NuxtLink></span>
          </li>
          <li class="flex gap-2">
            <span :class="data.business.phone ? 'text-success-700' : 'text-warning-700'" aria-hidden="true">{{ data.business.phone ? '✓' : '!' }}</span>
            <span v-if="data.business.phone" class="text-slate-800">Your number: {{ data.business.phone }}</span>
            <span v-else class="text-slate-700">No business number. <NuxtLink to="/dashboard/settings" class="font-medium text-primary-700 underline">Add it in Settings</NuxtLink> so it can share it.</span>
          </li>
          <li class="flex gap-2">
            <span :class="data.business.address ? 'text-success-700' : 'text-warning-700'" aria-hidden="true">{{ data.business.address ? '✓' : '!' }}</span>
            <span v-if="data.business.address" class="text-slate-800">Address: {{ data.business.address }}</span>
            <span v-else class="text-slate-700">No address. <NuxtLink to="/dashboard/settings" class="font-medium text-primary-700 underline">Add it in Settings</NuxtLink> so it can tell people where you are.</span>
          </li>
        </ul>
      </AppCard>

      <!-- 2. Owner's facts -->
      <AppCard title="2. What else should it know?">
        <p class="text-sm text-slate-600">
          Write it the way you'd tell a new receptionist. It only says what's written here, and passes everything else to you.
        </p>
        <div class="mt-3 space-y-3">
          <div v-for="(f, i) in facts" :key="i" class="rounded-2xl border border-slate-200 p-3">
            <div class="flex items-center gap-2">
              <input
                v-model="f.topic"
                :aria-label="`Topic ${i + 1}`"
                class="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm font-semibold text-slate-800 placeholder-slate-500 focus:ring-0"
                placeholder="Topic, e.g. Opening hours"
                maxlength="80"
              >
              <button type="button" class="rounded-full p-1 text-slate-600 hover:bg-slate-100" :aria-label="`Remove ${f.topic || 'this fact'}`" @click="facts.splice(i, 1)">
                <AppActionIcon name="x" />
              </button>
            </div>
            <textarea
              v-model="f.text"
              :aria-label="f.topic || `Fact ${i + 1}`"
              rows="2"
              maxlength="500"
              class="mt-1 w-full resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder-slate-500 focus:border-primary-500 focus:ring-primary-500"
              :placeholder="f.hint ? `e.g. ${f.hint}` : 'Write the details'"
            />
          </div>
        </div>
        <div class="-ml-2.5 mt-2 flex flex-wrap gap-1">
          <AppAction icon="plus" @click="facts.push({ topic: '', text: '' })">Add another</AppAction>
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-3">
          <AppButton v-if="isOwner" :loading="saving" @click="save">{{ data.assistant ? 'Save' : 'Save and try it' }}</AppButton>
          <span v-if="savedNote" class="text-sm text-success-700">{{ savedNote }}</span>
          <span v-if="!isOwner" class="text-sm text-slate-600">Only the owner can change the assistant.</span>
        </div>
        <p v-if="saveError" class="mt-2 text-sm text-red-700">{{ saveError }}</p>
      </AppCard>

      <!-- 3. Try it -->
      <AppCard title="3. Try it">
        <p v-if="!data.assistant" class="text-sm text-slate-600">Save first, then ask it anything a customer would.</p>
        <template v-else>
          <p class="text-sm text-slate-600">Ask what your customers ask. This is exactly what it would reply on WhatsApp.</p>
          <div class="mt-3 space-y-2 rounded-2xl bg-[#EFEAE2] p-3" aria-live="polite">
            <p v-if="!chat.length" class="py-6 text-center text-sm text-slate-700">Tap a question below or type your own.</p>
            <div v-for="(m, i) in chat" :key="i" class="flex" :class="m.role === 'user' ? 'justify-end' : 'justify-start'">
              <div class="max-w-[85%]">
                <p
                  class="whitespace-pre-line rounded-lg px-3 py-2 text-sm text-slate-800 shadow-sm"
                  :class="m.role === 'user' ? 'rounded-tr-none bg-[#D9FDD3]' : 'rounded-tl-none bg-white'"
                >
                  {{ m.content }}
                </p>
                <p v-if="m.note" class="mt-1 text-xs text-slate-700">{{ m.note }}</p>
              </div>
            </div>
            <div v-if="asking" class="flex justify-start">
              <p class="rounded-lg rounded-tl-none bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Typing…</p>
            </div>
          </div>
          <div class="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
            <button
              v-for="q in sampleQuestions"
              :key="q"
              type="button"
              class="whitespace-nowrap rounded-full bg-primary-50 px-3 py-1.5 text-sm font-medium text-primary-800 hover:bg-primary-100 disabled:opacity-50"
              :disabled="asking || !data.triesLeft"
              @click="ask(q)"
            >
              {{ q }}
            </button>
          </div>
          <form class="mt-2 flex gap-2" @submit.prevent="ask(question)">
            <input
              v-model="question"
              aria-label="Your test question"
              class="min-w-0 flex-1 rounded-full border border-slate-300 px-4 py-2 text-sm text-slate-800 placeholder-slate-500 focus:border-primary-500 focus:ring-primary-500"
              placeholder="Type a question"
              maxlength="500"
            >
            <AppButton type="submit" size="sm" :disabled="!question.trim() || asking || !data.triesLeft">Send</AppButton>
          </form>
          <div class="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>{{ data.triesLeft }} test questions left today</span>
            <button v-if="chat.length" type="button" class="font-medium text-primary-700 underline" @click="chat = []">Start again</button>
          </div>
          <p v-if="askError" class="mt-2 text-sm text-red-700">{{ askError }}</p>
        </template>
      </AppCard>

      <!-- 4. Go live -->
      <AppCard v-if="!live" title="4. Switch it on">
        <template v-if="!data.assistant">
          <p class="text-sm text-slate-600">Save what it should know first.</p>
        </template>
        <template v-else-if="!data.active">
          <p class="text-sm text-slate-600">
            The assistant is part of Pro ({{ planRupees(pro.monthly) }} a month, {{ PLAN_TRIAL_DAYS }} days free).
            Start Pro, then come back and switch it on.
          </p>
          <AppButton class="mt-3" size="sm" @click="navigateTo('/dashboard/billing')">See plans</AppButton>
        </template>
        <template v-else>
          <p class="text-sm text-slate-600">
            You'll get a WhatsApp link and a QR code to share. It replies from MemberBook's WhatsApp number, with your
            business name in the chat, and you can switch it off any time.
          </p>
          <AppButton v-if="isOwner" class="mt-3" :loading="switching" @click="setStatus('live')">Switch on my assistant</AppButton>
          <p v-if="statusError" class="mt-2 text-sm text-red-700">{{ statusError }}</p>
        </template>
      </AppCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { renderSVG } from "uqr";

definePageMeta({ layout: "dashboard", middleware: "org-required" });
useHead({ title: "WhatsApp assistant - MemberBook" });

interface AssistantData {
  active: boolean;
  type: string;
  business: { name: string; phone: string | null; address: string | null; upi: boolean };
  plans: { name: string; text: string }[];
  suggestions: { topic: string; hint: string }[];
  assistant: { status: "draft" | "live" | "off"; facts: { topic: string; text: string }[]; link: string; code: string; updatedAt: string } | null;
  stats: { enquiries: number; handoffs: number; visits: number };
  triesLeft: number;
}

const { orgId, currentOrg } = useOrg();
const isOwner = computed(() => currentOrg.value?.role === "owner");
const pro = getPlanDef("pro");
const { data, refresh } = await useFetch<AssistantData>(() => `/api/orgs/${orgId.value}/assistant`, { key: `assistant-${orgId.value}` });

const live = computed(() => data.value?.active && data.value.assistant?.status === "live");

// The owner's facts, with the usual questions as empty rows to start from.
const facts = ref<{ topic: string; text: string; hint?: string }[]>([]);
watch(data, (d) => {
  if (!d) return;
  facts.value = d.assistant?.facts.length
    ? d.assistant.facts.map(f => ({ ...f }))
    : d.suggestions.map(s => ({ topic: s.topic, text: "", hint: s.hint }));
}, { immediate: true });

const saving = ref(false);
const savedNote = ref("");
const saveError = ref("");
async function save() {
  saving.value = true;
  saveError.value = "";
  savedNote.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/assistant`, {
      method: "POST",
      body: { facts: facts.value.filter(f => f.topic.trim() && f.text.trim()).map(f => ({ topic: f.topic, text: f.text })) },
    });
    await refresh();
    savedNote.value = "Saved. Try it below.";
  }
  catch (e) {
    saveError.value = (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "Couldn't save. Please try again.";
  }
  finally {
    saving.value = false;
  }
}

const sampleQuestions = computed(() => {
  const byType: Record<string, string[]> = {
    gym: ["What are your fees?", "What time do you open?", "Can I come for a trial on Saturday at 7 am?", "Do you have a steam room?"],
    library: ["What is the monthly fee?", "What are the shifts?", "Can I come and see the seats tomorrow evening?", "Is there a canteen?"],
    coaching: ["What are the fees for Class 10?", "What are the batch timings?", "Can my son attend a demo class on Monday?", "What were last year's results?"],
    studio: ["What classes do you have?", "What are the fees?", "Can I try a class on Sunday morning?", "Do you have parking?"],
  };
  return byType[data.value?.type ?? ""] ?? ["What are your fees?", "What time do you open?", "Can I visit tomorrow at 5 pm?", "Do you deliver?"];
});

type ChatMsg = { role: "user" | "assistant"; content: string; note?: string };
const chat = ref<ChatMsg[]>([]);
const question = ref("");
const asking = ref(false);
const askError = ref("");
async function ask(q: string) {
  const text = q.trim();
  if (!text || asking.value) return;
  askError.value = "";
  question.value = "";
  chat.value.push({ role: "user", content: text });
  asking.value = true;
  try {
    const res = await $fetch<{ reply: string; handoff: boolean; visitTime: string | null; fallback: boolean }>(`/api/orgs/${orgId.value}/assistant/try`, {
      method: "POST",
      body: { history: chat.value.map(m => ({ role: m.role, content: m.content })) },
    });
    const note = res.visitTime
      ? `On WhatsApp this goes to your Enquiries as "wants to visit: ${res.visitTime}", and we email you to confirm it.`
      : res.handoff ? "It doesn't know this, so on WhatsApp it would pass the question to you by email. Add it above if you want it answered." : undefined;
    chat.value.push({ role: "assistant", content: res.reply, note });
    if (data.value) data.value.triesLeft = Math.max(0, data.value.triesLeft - 1);
  }
  catch (e) {
    chat.value.pop();
    question.value = text;
    askError.value = (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "It couldn't answer just now. Please try again.";
  }
  finally {
    asking.value = false;
  }
}

const switching = ref(false);
const statusError = ref("");
async function setStatus(status: "live" | "off") {
  if (status === "off" && !window.confirm("Switch off your assistant? People who message your link will get MemberBook's general replies instead.")) return;
  switching.value = true;
  statusError.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/assistant/status`, { method: "POST", body: { status } });
    await refresh();
  }
  catch (e) {
    statusError.value = (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "Couldn't change it. Please try again.";
  }
  finally {
    switching.value = false;
  }
}

const qr = computed(() => data.value?.assistant?.link
  ? renderSVG(data.value.assistant.link, { border: 1 }).replace("<svg ", "<svg width=\"100%\" role=\"img\" aria-label=\"QR code that opens a WhatsApp chat with your assistant\" ")
  : "");
const shareLink = computed(() => `https://wa.me/?text=${encodeURIComponent(`Have a question about ${data.value?.business.name ?? "us"}? Message us on WhatsApp and get an answer in seconds: ${data.value?.assistant?.link ?? ""}`)}`);
const copied = ref(false);
async function copy() {
  try {
    await navigator.clipboard.writeText(data.value?.assistant?.link || "");
    copied.value = true;
  }
  catch { /* clipboard blocked */ }
}
</script>
