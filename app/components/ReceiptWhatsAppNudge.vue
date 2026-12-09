<template>
  <Transition enter-active-class="transition duration-200" enter-from-class="translate-y-4 opacity-0" leave-active-class="transition duration-150" leave-to-class="translate-y-4 opacity-0">
    <div
      v-if="view"
      class="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-black/10 lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0"
      role="status"
      aria-live="polite"
    >
      <!-- Receipts are on: say it's going out -->
      <template v-if="view === 'sending'">
        <div class="flex items-start gap-3">
          <span class="mt-0.5 text-lg" aria-hidden="true">🧾</span>
          <p class="flex-1 text-sm text-slate-800">
            <span class="font-semibold">Payment saved.</span>{{ " " }}
            <template v-if="!skipWhy">Sending {{ who }} a thank-you with the PDF receipt on WhatsApp.</template>
            <template v-else-if="skipWhy === 'no_phone'">No WhatsApp receipt: {{ who }} has no phone number saved.</template>
            <template v-else>No WhatsApp receipt for this one: it isn't linked to a membership plan.</template>
          </p>
          <button type="button" class="-m-1 rounded-full p-1 text-slate-600 hover:bg-slate-100" aria-label="Close" @click="close()">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      </template>

      <!-- Can send, but switched off: one tap to switch on (and send this one) -->
      <template v-else-if="view === 'offer'">
        <p class="text-sm font-semibold text-slate-800">🧾 {{ skipWhy ? `Send ${t.membersLower} their receipts on WhatsApp?` : `Send ${who} the receipt on WhatsApp?` }}</p>
        <p class="mt-1 text-sm text-slate-600">
          We'll send a thank-you with the PDF receipt <template v-if="!skipWhy">now, and </template>after every payment you record from now on.
          Each one counts toward your monthly WhatsApp messages.
        </p>
        <p v-if="errorText" class="mt-2 text-sm text-red-700">{{ errorText }}</p>
        <div class="mt-3 flex items-center gap-2">
          <AppButton size="sm" :loading="busy" @click="switchOn()">Yes, send receipts</AppButton>
          <AppButton size="sm" variant="ghost" @click="notNow()">Not now</AppButton>
        </div>
      </template>

      <!-- Just switched on -->
      <template v-else-if="view === 'done'">
        <div class="flex items-start gap-3">
          <span class="mt-0.5 text-lg" aria-hidden="true">✅</span>
          <p class="flex-1 text-sm text-slate-800">
            <span class="font-semibold">Receipts are on.</span>{{ " " }}
            {{ sentNow ? `Sent to ${who}.` : "" }} Every payment you record now sends a thank-you with the receipt.
            <NuxtLink to="/dashboard/reminders" class="font-semibold text-primary-700 hover:underline" @click="close()">Change</NuxtLink>
          </p>
        </div>
      </template>

      <!-- Free plan: a quiet pointer to Autopilot -->
      <template v-else-if="view === 'plan'">
        <div class="flex items-start gap-3">
          <span class="mt-0.5 text-lg" aria-hidden="true">🧾</span>
          <p class="flex-1 text-sm text-slate-700">
            Payment saved. On Autopilot, we send {{ t.membersLower }} a WhatsApp thank-you with the PDF receipt for you.
            <NuxtLink to="/dashboard/billing" class="font-semibold text-primary-700 hover:underline" @click="close()">See plans</NuxtLink>
          </p>
          <button type="button" class="-m-1 rounded-full p-1 text-slate-600 hover:bg-slate-100" aria-label="Close" @click="notNow()">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      </template>

      <!-- Switched on but the plan can't send right now -->
      <template v-else-if="view === 'blocked'">
        <div class="flex items-start gap-3">
          <span class="mt-0.5 text-lg" aria-hidden="true">⚠️</span>
          <p class="flex-1 text-sm text-slate-800">
            Payment saved, but the WhatsApp receipt wasn't sent:
            {{ status?.reason === "limit" ? "your free trial's messages are used up." : "your plan isn't paid yet." }}
            <NuxtLink to="/dashboard/billing" class="font-semibold text-primary-700 hover:underline" @click="close()">Open plan</NuxtLink>
          </p>
          <button type="button" class="-m-1 rounded-full p-1 text-slate-600 hover:bg-slate-100" aria-label="Close" @click="close()">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      </template>
    </div>
  </Transition>
</template>

<script setup lang="ts">
// Shown after a payment is recorded (see useReceiptNudge). Quiet by design:
// it goes away by itself, and "Not now" keeps the offer away for 30 days.
interface ReceiptStatus {
  on: boolean;
  canSend: boolean;
  reason: "plan" | "own_number" | "unpaid" | "limit" | "unavailable" | null;
  isOwner: boolean;
  payment: { why: "no_membership" | "no_phone" | null } | null;
}

const { nudge, hide } = useReceiptNudge();
const { orgId } = useOrg();
const t = useTerminology();

const status = ref<ReceiptStatus | null>(null);
const view = ref<"sending" | "offer" | "done" | "plan" | "blocked" | null>(null);
const busy = ref(false);
const sentNow = ref(false);
const errorText = ref("");
let timer: ReturnType<typeof setTimeout> | null = null;

// Why this payment gets no receipt (no phone, or not for a membership period).
const skipWhy = computed(() => status.value?.payment?.why ?? null);
const who = computed(() => nudge.value?.memberName?.split(/\s+/)[0] || `the ${t.value.memberLower}`);
const SNOOZE_DAYS = 30;
const snoozeKey = computed(() => `mb-receipt-nudge-snooze-${orgId.value}`);

function snoozed() {
  try {
    const until = Number(localStorage.getItem(snoozeKey.value) || 0);
    return until > Date.now();
  }
  catch {
    return false;
  }
}

function autoHide(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(close, ms);
}

function close() {
  if (timer) clearTimeout(timer);
  view.value = null;
  hide();
}

function notNow() {
  try { localStorage.setItem(snoozeKey.value, String(Date.now() + SNOOZE_DAYS * 86400000)); }
  catch { /* private mode */ }
  close();
}

watch(() => nudge.value?.key, async (key) => {
  if (!key || !orgId.value) return;
  view.value = null;
  errorText.value = "";
  sentNow.value = false;
  try {
    status.value = await $fetch<ReceiptStatus>(`/api/orgs/${orgId.value}/receipts/whatsapp`, { query: { paymentId: nudge.value?.paymentId } });
  }
  catch {
    return;
  }
  const s = status.value;
  if (s.on && s.canSend) {
    view.value = "sending";
    autoHide(6000);
  }
  else if (s.on && (s.reason === "unpaid" || s.reason === "limit") && s.isOwner) {
    view.value = "blocked";
  }
  else if (!s.on && s.canSend && s.isOwner && !snoozed()) {
    view.value = "offer";
  }
  else if (!s.on && s.reason === "plan" && s.isOwner && !snoozed()) {
    view.value = "plan";
    autoHide(12000);
  }
});

async function switchOn() {
  if (!nudge.value) return;
  busy.value = true;
  errorText.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/collections/settings`, { method: "PUT", body: { thankYouReceipts: true } });
    const r = await $fetch<{ sent: boolean }>(`/api/orgs/${orgId.value}/payments/${nudge.value.paymentId}/whatsapp-receipt`, { method: "POST" }).catch(() => ({ sent: false }));
    sentNow.value = r.sent;
    view.value = "done";
    autoHide(7000);
  }
  catch (e: unknown) {
    errorText.value = (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "Could not switch it on. Please try again.";
  }
  finally {
    busy.value = false;
  }
}

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});
</script>
