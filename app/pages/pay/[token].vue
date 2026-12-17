<template>
  <div class="min-h-screen bg-slate-50 flex items-start justify-center px-4 py-10">
    <div class="w-full max-w-sm">
      <div v-if="error && !pay" class="rounded-2xl bg-white border border-slate-200 p-6 text-center shadow-sm">
        <h1 class="text-lg font-semibold text-slate-800">This link doesn't work</h1>
        <p class="text-sm text-slate-600 mt-2">It may have expired. Please ask for a new payment link.</p>
      </div>

      <div v-if="pay?.sample" class="mb-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" data-testid="pay-sample-note">
        <p class="font-bold">This is a sample</p>
        <p class="mt-1">It's the page your {{ pay.people || 'members' }} open when they tap Pay now. Theirs opens their UPI app and pays you directly{{ pay.upiId ? ` at ${pay.upiId}` : ', once you add your UPI ID in MemberBook' }}. The buttons here do nothing.</p>
        <NuxtLink to="/dashboard/quick-add" class="mt-2 inline-block font-bold text-amber-900 underline underline-offset-4">Back to MemberBook</NuxtLink>
      </div>

      <div v-if="pay && !error" class="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div class="bg-primary-600 px-6 py-5 text-white">
          <p class="text-sm opacity-90">Pay to</p>
          <h1 class="text-xl font-bold leading-tight">{{ pay.orgName }}</h1>
        </div>

        <div class="p-6 space-y-5">
          <!-- Already paid -->
          <div v-if="pay.paid" class="text-center space-y-2">
            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-700">
              <svg class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p class="text-base font-semibold text-slate-800">All paid. Thank you, {{ pay.memberFirstName }}!</p>
            <p class="text-sm text-slate-600">Nothing is due on this link.</p>
          </div>

          <template v-else>
            <div>
              <p class="text-sm text-slate-600">Hi {{ pay.memberFirstName }},</p>
              <p class="text-sm text-slate-700 mt-1">
                {{ pay.kind === 'renewal' ? `Renewal of your ${pay.planName} plan` : `Pending amount for your ${pay.planName} plan` }}
              </p>
              <p class="text-4xl font-bold text-slate-800 mt-3 tracking-tight">{{ formatCurrency(pay.amount) }}</p>
            </div>

            <div v-if="onlineResult === 'pending'" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              We're confirming your payment with the bank. This page will show "All paid" once it's done. Please don't pay again.
            </div>
            <div v-else-if="onlineResult === 'failed'" class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              The online payment didn't go through. No money was taken. Please try again.
            </div>

            <template v-if="pay.onlinePay">
              <button
                type="button"
                class="flex w-full items-center justify-center rounded-xl bg-primary-600 px-4 py-3.5 text-base font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
                :disabled="startingOnline"
                @click="payOnline"
              >
                {{ startingOnline ? "Opening…" : "Pay now" }}
              </button>
              <p class="text-xs text-slate-600 text-center -mt-2">
                UPI, card or net banking. Confirmed straight away, no screenshot needed.
              </p>
              <p v-if="onlineError" class="text-sm text-danger-700 text-center">{{ onlineError }}</p>
              <details v-if="pay.upiLink" class="rounded-xl border border-slate-200 p-3">
                <summary class="cursor-pointer text-sm font-medium text-slate-700">Or pay directly to their UPI ID</summary>
                <div class="mt-3 space-y-2">
                  <a :href="pay.upiLink" class="flex w-full items-center justify-center rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50" @click="track('upi_tap', 'any')">Open my UPI app</a>
                  <p class="text-xs text-slate-600">UPI ID: <span class="font-mono text-slate-800">{{ pay.upiId }}</span>. Tap "I have paid" below after paying.</p>
                </div>
              </details>
            </template>

            <template v-else-if="pay.upiLink">
              <!-- iPhone has no UPI app picker, so offer the common apps directly. -->
              <div v-if="isIos" class="space-y-2">
                <a
                  v-for="app in iosApps"
                  :key="app.name"
                  :href="app.href"
                  class="flex w-full items-center justify-center rounded-xl bg-primary-600 px-4 py-3.5 text-base font-semibold text-white hover:bg-primary-700"
                  @click="track('upi_tap', app.name)"
                >
                  Pay with {{ app.name }}
                </a>
              </div>
              <template v-else>
                <a
                  :href="pay.upiLink"
                  class="flex w-full items-center justify-center rounded-xl bg-primary-600 px-4 py-3.5 text-base font-semibold text-white hover:bg-primary-700"
                  @click="track('upi_tap', 'any')"
                >
                  Pay with any UPI app
                </a>
                <p class="text-xs text-slate-600 text-center -mt-2">
                  {{ autoOpened ? "Your UPI app should open now. If it didn't, tap the button." : "Google Pay, PhonePe, Paytm, BHIM or your bank app" }}
                </p>
              </template>

              <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p class="text-xs text-slate-600">Button not working? Pay {{ formatCurrency(pay.amount) }} to this UPI ID:</p>
                <div class="flex items-center justify-between gap-2 mt-1">
                  <p class="text-sm font-mono font-medium text-slate-800 break-all">{{ pay.upiId }}</p>
                  <button
                    type="button"
                    class="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    @click="copyUpi"
                  >
                    {{ copied ? "Copied" : "Copy" }}
                  </button>
                </div>
                <p class="text-xs text-slate-600 mt-1">Name: {{ pay.payeeName }}</p>
              </div>
            </template>
            <template v-else-if="pay.sample">
              <button type="button" class="flex w-full items-center justify-center rounded-xl bg-primary-600 px-4 py-3.5 text-base font-semibold text-white" @click.prevent>
                Pay with any UPI app
              </button>
              <p class="text-xs text-slate-600 text-center -mt-2">Google Pay, PhonePe, Paytm, BHIM or your bank app</p>
            </template>
            <p v-else class="text-sm text-slate-700">Please pay at the front desk on your next visit.</p>

            <div v-if="(!pay.onlinePay || pay.upiLink) && !pay.sample" class="border-t border-slate-100 pt-4">
              <p v-if="claimed" class="text-sm text-success-700 text-center">
                Thanks! We've let {{ pay.orgName }} know. They'll confirm your payment soon.
              </p>
              <button
                v-else
                type="button"
                class="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                :disabled="claiming"
                @click="claim"
              >
                {{ claiming ? "Please wait…" : "I have paid" }}
              </button>
            </div>
          </template>
        </div>
      </div>

      <p class="text-xs text-slate-600 text-center mt-6">
        Money goes directly to {{ pay?.orgName || "the business" }}.
      </p>
      <p v-if="pay" class="text-xs text-slate-600 text-center mt-8">
        Fee reminders by
        <a href="https://memberbook.in/?utm_source=pay_link&utm_medium=referral&utm_campaign=pay_footer" target="_blank" rel="noopener" class="font-semibold text-slate-700 hover:underline">MemberBook</a>.
        Free for gyms, libraries and coaching classes.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: false });

const route = useRoute();
const token = String(route.params.token);
const { formatCurrency } = useFormatCurrency();

interface PayInfo {
  orgName: string;
  memberFirstName: string;
  planName: string;
  kind: "due" | "renewal";
  amount: number;
  paid: boolean;
  claimed: boolean;
  upiId: string | null;
  payeeName: string;
  upiLink: string | null;
  onlinePay: boolean;
  /** The sample a new owner sends themselves: shows the page, takes no money, records nothing. */
  sample?: boolean;
  people?: string;
}

const { data: pay, error } = await useFetch<PayInfo>(`/api/pay/${token}`);

// The link preview in WhatsApp shows the business, not us.
useHead(() => ({
  title: pay.value ? `Pay ${pay.value.orgName}` : "Payment link",
  titleTemplate: null,
  meta: [
    { name: "robots", content: "noindex, nofollow" },
    { property: "og:title", content: pay.value ? `Pay ${pay.value.orgName}` : "Payment link" },
    { property: "og:description", content: pay.value && !pay.value.paid ? `${formatCurrency(pay.value.amount)} for your ${pay.value.planName} plan. Tap to pay by UPI.` : "Payment link" },
    { property: "og:site_name", content: pay.value?.orgName || "Payment" },
    { name: "description", content: pay.value ? `Pay ${pay.value.orgName} by UPI` : "Payment link" },
  ],
}));

// Open the member's UPI app straight away, once per visit. Android shows its
// app picker; iPhone can't, so it gets one button per app instead.
const isIos = ref(false);
const autoOpened = ref(false);
const iosApps = computed(() => {
  const q = pay.value?.upiLink?.split("?")[1] ?? "";
  return [
    { name: "Google Pay", href: `gpay://upi/pay?${q}` },
    { name: "PhonePe", href: `phonepe://pay?${q}` },
    { name: "Paytm", href: `paytmmp://pay?${q}` },
  ];
});
// Record what the member does here (opened, tapped to pay), so the owner can see
// whether reminder links get used. MemberBook's own browsers are left out.
function track(type: "open" | "upi_auto" | "upi_tap" | "upi_copy" | "online_tap", detail?: string) {
  if (isInternalBrowser() || pay.value?.sample) return;
  try {
    // keepalive: the request survives the jump to the UPI app.
    fetch(`/api/pay/${token}/event`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, detail }),
    }).catch(() => {});
  }
  catch {
    // Never let tracking get in the way of paying.
  }
}

onMounted(() => {
  const ua = navigator.userAgent || "";
  isIos.value = /iPhone|iPad|iPod/i.test(ua);
  const p = pay.value;
  if (p && !p.paid) {
    // One open per visit: coming back from the UPI app isn't a new open.
    let first = true;
    try {
      first = !sessionStorage.getItem(`pay-seen-${token}`);
      sessionStorage.setItem(`pay-seen-${token}`, "1");
    }
    catch {
      // Storage blocked: count it.
    }
    if (first) track("open");
  }
  if (!p?.upiLink || p.paid || p.onlinePay || claimed.value || !/Android/i.test(ua)) return;
  const key = `upi-opened-${token}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  }
  catch {
    // Storage blocked: still open once.
  }
  autoOpened.value = true;
  track("upi_auto");
  window.location.href = p.upiLink;
});

// Back from Razorpay: ?online=paid|pending|failed. "paid" shows as All paid from the server.
const onlineResult = computed(() => {
  const v = String(route.query.online ?? "");
  return v === "pending" || v === "failed" ? v : null;
});
const startingOnline = ref(false);
const onlineError = ref("");
async function payOnline() {
  startingOnline.value = true;
  onlineError.value = "";
  track("online_tap");
  try {
    const r = await $fetch<{ url: string }>(`/api/pay/${token}/online`, { method: "POST" });
    window.location.href = r.url;
  }
  catch (e) {
    const err = e as { data?: { statusMessage?: string } };
    onlineError.value = err.data?.statusMessage || "Couldn't open the payment page. Please try again.";
    startingOnline.value = false;
  }
}

const claimed = ref(false);
watch(pay, (p) => { if (p?.claimed) claimed.value = true; }, { immediate: true });
const claiming = ref(false);
async function claim() {
  claiming.value = true;
  try {
    await $fetch(`/api/pay/${token}/claim`, { method: "POST" });
    claimed.value = true;
  }
  catch {
    // Not worth an error screen; let them try again.
  }
  finally {
    claiming.value = false;
  }
}

const copied = ref(false);
async function copyUpi() {
  if (!pay.value?.upiId) return;
  track("upi_copy");
  try {
    await navigator.clipboard.writeText(pay.value.upiId);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  }
  catch {
    // Clipboard blocked; the ID is visible to copy by hand.
  }
}
</script>
