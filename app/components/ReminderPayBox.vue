<template>
  <div>
    <template v-if="bill.status === 'claimed'">
      <div class="flex items-start gap-3">
        <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700" aria-hidden="true">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
        </span>
        <div>
          <p class="text-base font-semibold text-slate-800">Thanks, we're checking your payment</p>
          <p class="mt-1 text-sm text-slate-700">
            We'll email you as soon as it's confirmed, usually within a day.
            <template v-if="bill.upiRef">UPI reference {{ bill.upiRef }}.</template>
            Nothing else to do.
          </p>
        </div>
      </div>
    </template>

    <template v-else>
      <p v-if="showIntro" class="text-sm text-slate-700">
        {{ formatCurrency(bill.amount) }} for {{ periodText }}<template v-if="included">, with up to {{ included.toLocaleString('en-IN') }} WhatsApp reminders a month</template>.
        You pay by UPI. Nothing is charged automatically.
      </p>

      <!-- Step 1: pay -->
      <div class="mt-4">
        <p class="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span class="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">1</span>
          Pay {{ formatCurrency(bill.amount) }} by UPI
        </p>

        <template v-if="bill.upiLink">
          <div class="mt-3 space-y-2">
            <template v-if="isIos">
              <a
                v-for="app in iosApps"
                :key="app.name"
                :href="app.href"
                class="flex w-full items-center justify-center rounded-full bg-primary-600 px-4 py-3.5 text-base font-bold text-white hover:bg-primary-700"
              >
                Pay {{ formatCurrency(bill.amount) }} with {{ app.name }}
              </a>
            </template>
            <a
              v-else-if="isPhone"
              :href="bill.upiLink"
              class="flex w-full items-center justify-center gap-2 rounded-full bg-primary-600 px-4 py-4 shadow-md shadow-primary-500/25 text-base font-bold text-white hover:bg-primary-700"
            >
              Pay {{ formatCurrency(bill.amount) }} with UPI
            </a>
            <p v-if="isPhone && !isIos" class="text-center text-xs text-slate-600">Opens Google Pay, PhonePe, Paytm or any UPI app with the amount filled in.</p>
          </div>

          <div v-if="!isPhone || showQr" class="mt-3 flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-3">
            <div v-html="qrSvg(bill.upiLink)" />
            <p class="mt-1 text-center text-xs text-slate-600">Scan with any UPI app to pay {{ formatCurrency(bill.amount) }}</p>
          </div>

          <div class="mt-3 rounded-xl bg-white/70 p-3 text-sm text-slate-700 ring-1 ring-slate-200">
            <p v-if="isPhone">If your UPI app shows an error, pay to this UPI ID instead:</p>
            <p v-else>Or pay to this UPI ID:</p>
            <div class="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <span class="min-w-0 truncate font-mono text-sm font-semibold text-slate-800">{{ bill.payTo }}</span>
              <button type="button" class="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-primary-700 hover:bg-primary-50" @click="copyUpi">
                {{ copied ? 'Copied' : 'Copy' }}
              </button>
            </div>
            <p class="mt-1 text-xs text-slate-600">Amount {{ formatCurrency(bill.amount) }}. Your app may show our founder's name instead of {{ bill.payeeName }}.</p>
            <button v-if="isPhone && !showQr" type="button" class="mt-2 text-xs font-semibold text-primary-700 underline" @click="showQr = true">
              Paying from another phone? Show QR code
            </button>
          </div>
        </template>
        <p v-else class="mt-2 text-sm text-slate-700">We'll email you the payment details.</p>
      </div>

      <!-- Step 2: tell us -->
      <form class="mt-5" @submit.prevent="claim">
        <p class="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span class="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">2</span>
          Paid? Tell us here
        </p>
        <AppButton type="submit" variant="secondary" size="lg" class="mt-3 w-full !border-2 !border-primary-600 !bg-white !text-primary-700" :loading="claiming">I have paid {{ formatCurrency(bill.amount) }}</AppButton>
        <details class="mt-2 text-sm text-slate-700" :open="!!upiRef">
          <summary class="cursor-pointer text-xs font-semibold text-slate-600">Add the UPI reference number (optional)</summary>
          <div class="mt-2">
            <AppInput v-model="upiRef" label="UPI reference number" placeholder="12 digits, e.g. 434512345678" />
            <p class="mt-1 text-xs text-slate-600">It's the "UPI Ref No." or "UTR" on the payment success screen. It helps us find your payment faster.</p>
          </div>
        </details>
        <p v-if="error" class="mt-2 text-sm text-danger-700" role="alert">{{ error }}</p>
        <p class="mt-2 text-xs text-slate-600">{{ afterText }}</p>
      </form>
    </template>
  </div>
</template>

<script setup lang="ts">
// Paying for the Autopilot or Pro plan, made for a phone: one big UPI button
// (an app per button on iPhone), the UPI ID to copy if the app refuses the
// link, a QR for paying from another phone, then "I have paid" (the UPI
// reference is optional: the payment note names the business and bill).
// Used on the plan page and in Fees due.
import { renderSVG } from "uqr";

export interface ReminderBill {
  id: number;
  amount: number;
  status: string;
  upiRef: string | null;
  upiLink: string | null;
  payTo: string | null;
  payeeName: string;
  /** Days this payment buys (365 for a yearly plan). */
  days?: number;
  planName?: string;
}

const props = withDefaults(defineProps<{
  bill: ReminderBill;
  included?: number;
  showIntro?: boolean;
  /** What happens once we confirm, e.g. "Reminders start the morning after we confirm it." */
  afterText?: string;
}>(), {
  included: 0,
  showIntro: true,
  afterText: "We check it and email you, usually within a day. Your plan switches on (or carries on) from then.",
});
const emit = defineEmits<{ claimed: [] }>();

const { orgId } = useOrg();
const { formatCurrency } = useFormatCurrency();

const periodText = computed(() => {
  const span = (props.bill.days ?? 30) > 30 ? "1 year" : "30 days";
  return props.bill.planName ? `${span} of ${props.bill.planName}` : span;
});

// Default to the phone layout (most owners); desktops get the QR first after mount.
const isPhone = ref(true);
const isIos = ref(false);
const showQr = ref(false);
onMounted(() => {
  const ua = navigator.userAgent;
  isIos.value = /iPhone|iPad|iPod/i.test(ua);
  isPhone.value = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
});
const iosApps = computed(() => {
  const q = props.bill.upiLink?.split("?")[1] ?? "";
  return [
    { name: "Google Pay", href: `gpay://upi/pay?${q}` },
    { name: "PhonePe", href: `phonepe://pay?${q}` },
    { name: "Paytm", href: `paytmmp://pay?${q}` },
  ];
});

const copied = ref(false);
async function copyUpi() {
  try {
    await navigator.clipboard.writeText(props.bill.payTo || "");
    copied.value = true;
    setTimeout(() => (copied.value = false), 2500);
  }
  catch {
    // Clipboard blocked; the ID is on screen to copy by hand.
  }
}

const upiRef = ref("");
const claiming = ref(false);
const error = ref("");

async function claim() {
  claiming.value = true;
  error.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/add-ons/bills/${props.bill.id}/claim`, { method: "POST", body: { upiRef: upiRef.value } });
    emit("claimed");
  }
  catch (e: unknown) {
    error.value = (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "Could not save. Please try again.";
  }
  finally {
    claiming.value = false;
  }
}

function qrSvg(text: string) {
  return renderSVG(text, { border: 1 }).replace("<svg ", "<svg width=\"176\" height=\"176\" role=\"img\" aria-label=\"UPI QR code\" ");
}
</script>
