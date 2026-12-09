<template>
  <div class="p-4 space-y-4 max-w-3xl">
    <div class="flex items-center gap-2">
      <NuxtLink to="/dashboard/collections" class="-ml-2 rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label="Back to Fees due">
        <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
      </NuxtLink>
      <div>
        <h1 class="text-xl font-bold text-slate-800">WhatsApp reminders</h1>
        <p class="text-sm text-slate-600">Every reminder, who read it, who replied and who paid.</p>
      </div>
    </div>

    <div v-if="status === 'pending' && !data" class="space-y-3">
      <div v-for="n in 3" :key="n" class="h-24 animate-pulse rounded-2xl bg-slate-100" />
    </div>
    <p v-else-if="error" class="text-sm text-red-700">Could not load your reminders. Pull down to try again.</p>

    <template v-else-if="data">
      <!-- Members who tapped "I have paid": the owner confirms in Fees due -->
      <NuxtLink v-if="data.saysPaidCount" to="/dashboard/collections" class="block rounded-2xl border border-amber-300 bg-amber-50 p-4">
        <p class="text-sm font-semibold text-slate-800">
          {{ data.saysPaidCount }} {{ data.saysPaidCount === 1 ? `${t.memberLower} says they've` : `${t.membersLower} say they've` }} paid
        </p>
        <p class="mt-0.5 text-sm text-slate-700">Check your UPI app or bank, then tap Confirm paid. <span class="font-semibold text-primary-700">Go to Fees due →</span></p>
      </NuxtLink>

      <!-- Allowance -->
      <AppCard v-if="data.usage">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-700">
          {{ inTrial ? `Free trial · ${shortDate(data.period.since)} to ${shortDate(data.trialUntil!)}` : "This month" }}
        </p>
        <p class="mt-1 text-3xl font-extrabold tracking-tight text-slate-800">
          {{ data.usage.used }} <span class="text-base font-semibold text-slate-600">of {{ data.usage.limit }} used</span>
        </p>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-primary-100" role="progressbar" :aria-valuenow="data.usage.used" aria-valuemin="0" :aria-valuemax="data.usage.limit">
          <div class="h-full rounded-full" :class="data.usage.used >= data.usage.limit ? 'bg-accent-500' : 'bg-primary-600'" :style="{ width: `${Math.min(100, (data.usage.used / Math.max(1, data.usage.limit)) * 100)}%` }" />
        </div>
        <p class="mt-2 text-sm text-slate-600">
          <template v-if="left > 0"><span class="font-semibold text-slate-800">{{ left }} left</span> · </template>
          <template v-else-if="data.trialUntil"><span class="font-semibold text-slate-800">All used</span> · </template>
          <template v-else><span class="font-semibold text-slate-800">{{ -left }} extra</span> at 20 paise each · </template>
          <template v-if="inTrial">trial ends {{ shortDate(data.trialUntil!) }}</template><template v-else>resets {{ shortDate(data.resetsOn) }}</template>
        </p>
        <p class="mt-1 text-xs text-slate-600">Every message from MemberBook's number that didn't fail: reminders, thank-you receipts and wishes.</p>
      </AppCard>
      <AppCard v-else-if="data.via === 'own'">
        <p class="text-sm text-slate-700">Reminders go out from your own WhatsApp number, so there is no monthly limit from MemberBook.</p>
      </AppCard>

      <!-- Reminder schedule, pause and per-member stops -->
      <AppCard>
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-700">Reminder settings</p>
            <p class="mt-1 text-sm font-semibold" :class="state.cls">{{ state.label }}</p>
          </div>
          <AppAction v-if="isOwner && !editing" icon="settings" tone="primary" class="-mr-2.5 -mt-1" @click="startEdit()">Change</AppAction>
        </div>

        <template v-if="!editing">
          <ul class="mt-3 space-y-1.5 text-sm text-slate-700">
            <li>📅 First reminder <span class="font-semibold text-slate-800">{{ startText(data.schedule.startDay) }}</span></li>
            <li>🔁 Then every <span class="font-semibold text-slate-800">{{ data.schedule.gapDays }} days</span>, up to <span class="font-semibold text-slate-800">{{ data.schedule.maxCount }} {{ data.schedule.maxCount === 1 ? "reminder" : "reminders" }}</span> per fee</li>
            <li>✅ Stops as soon as they pay or tap "I have paid"</li>
          </ul>
          <div v-if="isOwner && data.schedule.autoOn" class="-ml-2.5 mt-2 flex flex-wrap">
            <template v-if="data.schedule.pausedUntil">
              <AppAction icon="play" tone="primary" :loading="saving === 'resume'" @click="setPause(null)">Resume reminders</AppAction>
            </template>
            <template v-else-if="pauseOpen">
              <AppAction icon="pause" tone="slate" :loading="saving === 'week'" @click="setPause('week')">Pause for 1 week</AppAction>
              <AppAction icon="pause" tone="slate" :loading="saving === 'off'" @click="setPause('off')">Pause until I resume</AppAction>
              <AppAction tone="slate" @click="pauseOpen = false">Cancel</AppAction>
            </template>
            <AppAction v-else icon="pause" tone="slate" @click="pauseOpen = true">Pause all reminders</AppAction>
          </div>
          <p v-else-if="!data.schedule.autoOn" class="mt-2 text-sm text-slate-600">
            Automatic reminders are off. <NuxtLink to="/dashboard/collections" class="font-semibold text-primary-700 hover:underline">Turn them on in Fees due</NuxtLink>
          </p>
        </template>

        <form v-else class="mt-3 space-y-3" @submit.prevent="saveSchedule()">
          <AppSelect v-model="form.startDay" label="First reminder" :options="startOptions" />
          <AppSelect v-model="form.maxCount" :label="`Reminders per fee`" :options="[1, 2, 3, 4, 5].map(n => ({ value: n, label: String(n) }))" />
          <AppSelect v-model="form.gapDays" label="Days between reminders" :options="[2, 3, 4, 5, 6, 7].map(n => ({ value: n, label: `${n} days` }))" />
          <p class="text-xs text-slate-600">We suggest: on the due date, 3 reminders, 3 days apart. Reminders always stop when they pay or tap "I have paid".</p>
          <p v-if="saveError" class="text-sm text-red-700">{{ saveError }}</p>
          <div class="flex gap-2">
            <AppButton type="submit" size="sm" :loading="saving === 'schedule'">Save</AppButton>
            <AppButton type="button" size="sm" variant="secondary" @click="editing = false">Cancel</AppButton>
          </div>
        </form>

        <!-- Thank-you with the PDF receipt when a payment is recorded -->
        <div v-if="data.via !== 'own'" class="mt-3 flex items-start justify-between gap-3 border-t border-slate-100 pt-3">
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-800">🧾 Thank-you receipt on WhatsApp</p>
            <p class="mt-0.5 text-xs text-slate-600">
              When you record a payment, the {{ t.memberLower }} gets a thank-you with their PDF receipt.
              <template v-if="data.via === 'memberbook'">Each one counts toward your {{ data.usage?.limit ?? 500 }} messages.</template>
              <template v-else>Part of the Autopilot plan. <NuxtLink to="/dashboard/billing" class="font-semibold text-primary-700 hover:underline">See plans</NuxtLink></template>
            </p>
            <p v-if="receiptError" class="mt-1 text-xs text-red-700">{{ receiptError }}</p>
          </div>
          <button
            v-if="isOwner && data.via === 'memberbook'"
            type="button"
            role="switch"
            :aria-checked="data.schedule.thankYouReceipts"
            aria-label="Send a thank-you receipt on WhatsApp"
            class="relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-60"
            :class="data.schedule.thankYouReceipts ? 'bg-primary-600' : 'bg-slate-300'"
            :disabled="saving === 'receipts'"
            @click="toggleReceipts()"
          >
            <span class="inline-block h-5 w-5 rounded-full bg-white shadow transition-transform" :class="data.schedule.thankYouReceipts ? 'translate-x-6' : 'translate-x-1'" />
          </button>
          <span v-else-if="data.via === 'memberbook'" class="shrink-0 text-sm font-semibold" :class="data.schedule.thankYouReceipts ? 'text-primary-700' : 'text-slate-600'">{{ data.schedule.thankYouReceipts ? "On" : "Off" }}</span>
        </div>

        <div v-if="data.stoppedMembers.length" class="mt-3 border-t border-slate-100 pt-3">
          <p class="text-sm text-slate-700">Stopped for {{ data.stoppedMembers.length }} {{ data.stoppedMembers.length === 1 ? t.memberLower : t.membersLower }}:</p>
          <ul class="mt-1">
            <li v-for="m in data.stoppedMembers" :key="m.id" class="flex items-center justify-between gap-2 py-1">
              <NuxtLink :to="`/dashboard/members/${m.id}`" class="truncate text-sm font-medium text-slate-800 hover:underline">{{ m.name }}</NuxtLink>
              <AppAction icon="play" tone="primary" class="-mr-2.5" :loading="stopping === m.id" @click="setStopped(m.id, false)">Restart</AppAction>
            </li>
          </ul>
        </div>
      </AppCard>

      <!-- What happened to this month's reminders: the parts add up to the total -->
      <AppCard>
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-700">{{ inTrial ? "Reminders in your free trial" : "This month's reminders" }}</p>
        <p class="mt-1 text-3xl font-extrabold tracking-tight text-slate-800">{{ data.month.total }} <span class="text-base font-semibold text-slate-600">sent</span></p>
        <ul class="mt-3 divide-y divide-slate-100 text-sm">
          <li class="flex items-center justify-between py-2">
            <span class="text-slate-700"><span class="font-semibold text-sky-700">✓✓</span> Reached the {{ t.memberLower }}</span>
            <span class="font-bold text-slate-800">{{ data.month.delivered }}</span>
          </li>
          <li class="flex items-center justify-between py-2 pl-6">
            <span class="text-slate-600">of these, read</span>
            <span class="font-semibold text-slate-700">{{ data.month.read }}</span>
          </li>
          <li v-if="data.month.waiting" class="flex items-center justify-between py-2">
            <span class="text-slate-700"><span class="font-semibold text-slate-600">✓</span> Waiting (phone off or no internet)</span>
            <span class="font-bold text-slate-800">{{ data.month.waiting }}</span>
          </li>
          <li class="flex items-center justify-between py-2">
            <span class="text-slate-700"><span class="font-semibold text-red-700">✕</span> Failed, not counted</span>
            <span class="font-bold text-slate-800">{{ data.month.failed }}</span>
          </li>
        </ul>
        <p v-if="data.usage" class="mt-2 text-xs text-slate-600">{{ data.month.total }} sent − {{ data.month.failed }} failed = {{ data.month.sent }} reminders counted in your {{ data.usage.limit }}.</p>
      </AppCard>

      <!-- Money -->
      <AppCard>
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-700">Paid after a reminder</p>
        <p class="mt-1 text-3xl font-extrabold tracking-tight text-primary-700">{{ formatCurrency(data.month.paidAmount) }}</p>
        <p class="text-sm text-slate-600">{{ data.month.paidCount }} {{ data.month.paidCount === 1 ? t.memberLower : t.membersLower }} paid {{ inTrial ? "in your free trial" : "this month" }} after getting a reminder</p>
        <p class="mt-1 text-xs text-slate-600">Counts payments dated on or after the reminder day and entered within 7 days, including ones you marked paid yourself.</p>
      </AppCard>
      <!-- From reminder to payment: where members stop -->
      <AppCard v-if="data.payLinkFunnel.reminded">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-700">Pay link, since {{ shortDate(data.payLinkFunnel.since) }}</p>
        <p class="mt-1 text-sm text-slate-600">Of {{ data.payLinkFunnel.reminded }} {{ data.payLinkFunnel.reminded === 1 ? t.memberLower : t.membersLower }} sent a reminder:</p>
        <ul class="mt-2 divide-y divide-slate-100 text-sm">
          <li v-for="step in funnelSteps" :key="step.label" class="flex items-center gap-3 py-2">
            <span class="w-40 shrink-0 text-slate-700">{{ step.label }}</span>
            <span class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <span class="block h-full rounded-full" :class="step.bar" :style="{ width: `${(step.value / Math.max(1, data.payLinkFunnel.reminded)) * 100}%` }" />
            </span>
            <span class="w-8 shrink-0 text-right font-bold text-slate-800">{{ step.value }}</span>
          </li>
        </ul>
        <p class="mt-2 text-xs text-slate-600">"Paid" counts every payment you recorded after a reminder, cash too. On Android phones the UPI app opens by itself with the link.</p>
      </AppCard>

      <p v-if="data.previous" class="-mt-1 text-sm text-slate-600">
        <span class="font-semibold text-slate-700">{{ data.previous.label }}:</span>
        {{ data.previous.total }} sent, {{ data.previous.delivered }} reached, {{ data.previous.failed }} failed ·
        {{ formatCurrency(data.previous.paidAmount) }} paid after a reminder
      </p>

      <!-- Filters -->
      <div v-if="items.length" class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <button
          v-for="f in filters"
          :key="f.key"
          type="button"
          class="shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium"
          :class="filter === f.key ? 'border-primary-600 bg-primary-600 text-white' : 'border-slate-200 bg-white text-slate-700'"
          @click="filter = f.key"
        >
          {{ f.label }} {{ f.count }}
        </button>
      </div>

      <AppEmptyState
        v-if="!items.length"
        title="No reminders yet"
        :description="`Reminders you send from Fees due, by hand or automatically, will show up here with their ticks, replies and payments.`"
      />
      <p v-else-if="!shown.length" class="text-sm text-slate-600">Nothing here.</p>

      <div v-for="day in days" :key="day.date">
        <p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{{ day.label }} · {{ day.items.length }}</p>
        <ul class="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          <li v-for="r in day.items" :key="r.id" class="px-3 py-3">
            <div class="flex items-start gap-3">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 text-sm font-bold text-primary-700">
                <MemberPhoto v-if="r.photoKey && orgId" :org-id="orgId" :member-id="r.memberId" :photo-key="r.photoKey" :alt="r.memberName" />
                <template v-else>{{ initials(r.memberName) }}</template>
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-2">
                  <NuxtLink :to="`/dashboard/members/${r.memberId}`" class="truncate font-semibold text-slate-800 hover:underline">{{ r.memberName }}</NuxtLink>
                  <span class="shrink-0 text-sm font-bold text-slate-800">{{ formatCurrency(r.amount) }}</span>
                </div>
                <p class="mt-0.5 text-sm text-slate-600">
                  {{ time(r.createdAt) }} ·
                  <span class="font-semibold text-slate-700">{{ ordinal(r.seq) }} reminder</span> ·
                  <span :class="tick(r).cls">{{ tick(r).label }}</span>
                  <template v-if="r.sentBy"> · by {{ r.sentBy }}</template>
                </p>

                <span v-if="r.paidAfter" class="mt-1.5 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                  Paid {{ formatCurrency(r.paidAfter.amount) }} · {{ dayText(`${r.paidAfter.date}T12:00:00+05:30`) }}
                </span>
                <span v-else-if="r.saysPaidAt" class="mt-1.5 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  Says paid {{ dayText(r.saysPaidAt) }}, {{ time(r.saysPaidAt) }} · confirm it
                </span>
                <span v-else-if="r.status === 'failed'" class="mt-1.5 inline-block rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800">
                  {{ failText(r.error) }}
                </span>
                <span v-else-if="r.channel === 'whatsapp_api'" class="mt-1.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  Not paid yet
                </span>
                <span v-if="r.stopped" class="ml-1 mt-1.5 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  Reminders stopped
                </span>

                <p v-if="r.payPage" class="mt-1.5 text-xs text-slate-600">
                  <span class="font-semibold text-slate-700">Opened pay link</span>{{ payPageText(r.payPage) }}<span v-if="r.payPage.payTaps" class="font-semibold text-slate-700"> · tapped Pay</span>
                </p>

                <div v-for="(m, i) in r.replies" :key="i" class="mt-2 rounded-r-xl border-l-[3px] border-primary-400 bg-primary-50 px-3 py-2 text-sm text-slate-800">
                  <p class="whitespace-pre-wrap break-words">{{ m.body }}</p>
                  <p class="mt-0.5 text-xs text-slate-600">Replied {{ dayText(m.at) }}, {{ time(m.at) }}</p>
                </div>

                <div v-if="open === r.id" class="mt-2 rounded-xl rounded-tl-sm bg-[#e7f6e9] px-3 py-2 text-[13px] leading-relaxed text-slate-800">
                  <p class="whitespace-pre-wrap break-words" v-html="waFormat(r.body)" />
                </div>

                <div class="-ml-2.5 mt-1 flex flex-wrap">
                  <AppAction v-if="r.saysPaidAt" icon="check" tone="primary" to="/dashboard/collections">Confirm paid</AppAction>
                  <AppAction v-if="r.replies.length && r.phone" icon="whatsapp" tone="whatsapp" :href="`https://wa.me/${r.phone}`" external>Reply</AppAction>
                  <AppAction v-if="r.status === 'failed'" icon="edit" tone="primary" :to="`/dashboard/members/${r.memberId}`">Fix number</AppAction>
                  <AppAction v-if="r.status === 'failed' && r.phone" icon="phone" tone="slate" :href="`tel:+${r.phone}`">Call</AppAction>
                  <AppAction icon="eye" tone="slate" @click="open = open === r.id ? null : r.id">{{ open === r.id ? "Hide" : "Message" }}</AppAction>
                  <AppAction v-if="r.stopped" icon="play" tone="slate" :loading="stopping === r.memberId" @click="setStopped(r.memberId, false)">Restart reminders</AppAction>
                  <AppAction v-else-if="!r.paidAfter && !r.saysPaidAt" icon="pause" tone="slate" :loading="stopping === r.memberId" @click="setStopped(r.memberId, true)">Stop reminders</AppAction>
                </div>
              </div>
            </div>
          </li>
        </ul>
      </div>

      <p v-if="items.length" class="pb-4 text-center text-xs text-slate-600">
        Showing the last {{ data.listDays }} days. When a {{ t.memberLower }} replies we also email you. Tap Reply to answer from your own WhatsApp.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "dashboard", middleware: "org-required" });
useHead({ title: "WhatsApp reminders - MemberBook" });

interface Reminder {
  id: number;
  /** 1 for the first reminder for this fee, 2 for the second, and so on. */
  seq: number;
  createdAt: string;
  memberId: number;
  memberName: string;
  photoKey: string | null;
  phone: string | null;
  kind: string;
  channel: string;
  via: string | null;
  status: string;
  error: string | null;
  sentBy: string | null;
  amount: number;
  body: string;
  replies: Array<{ at: string; body: string }>;
  paidAfter: { at: string; date: string; amount: number } | null;
  payPage: { opens: number; firstOpenAt: string | null; upiOpens: number; payTaps: number; lastPayTapAt: string | null; apps: string[]; device: string | null } | null;
  stopped: boolean;
  saysPaidAt: string | null;
}
interface Report {
  via: "own" | "memberbook" | null;
  usage: { used: number; limit: number } | null;
  blocked: "limit" | "unpaid" | null;
  trialUntil: string | null;
  paidUntil: string | null;
  resetsOn: string;
  period: { since: string; kind: "trial" | "month" };
  previous: { label: string; total: number; delivered: number; failed: number; paidAmount: number } | null;
  month: { total: number; sent: number; waiting: number; delivered: number; read: number; failed: number; replied: number; paidCount: number; paidAmount: number };
  listDays: number;
  payLinkFunnel: { since: string; reminded: number; read: number; opened: number; upi: number; paid: number };
  saysPaidCount: number;
  schedule: { autoOn: boolean; startDay: number; maxCount: number; gapDays: number; pausedUntil: string | null; thankYouReceipts: boolean };
  stoppedMembers: Array<{ id: number; name: string; photoKey: string | null }>;
  reminders: Reminder[];
}

const { orgId, currentOrg } = useOrg();
const t = useTerminology();
const { formatCurrency } = useFormatCurrency();

const { data, status, error, refresh } = await useFetch<Report>(() => `/api/orgs/${orgId.value}/reminders`);
const isOwner = computed(() => currentOrg.value?.role === "owner");

// ---- Reminder settings ----
const startOptions = [
  { value: -2, label: "2 days before the due date" },
  { value: 0, label: "On the due date" },
  { value: 1, label: "1 day after the due date" },
];
function startText(day: number) {
  return day < 0 ? `${-day} days before the due date` : day === 0 ? "on the due date" : `${day} day after the due date`;
}
const state = computed(() => {
  const s = data.value?.schedule;
  if (!s?.autoOn) return { label: "Automatic reminders off", cls: "text-slate-700" };
  if (s.pausedUntil) {
    return s.pausedUntil >= "9999" ? { label: "Paused until you resume", cls: "text-amber-800" } : { label: `Paused until ${shortDate(s.pausedUntil)}`, cls: "text-amber-800" };
  }
  return { label: "● On, every morning", cls: "text-primary-700" };
});
const editing = ref(false);
const pauseOpen = ref(false);
const saving = ref<string | null>(null);
const saveError = ref("");
const form = reactive({ startDay: "0", maxCount: "3", gapDays: "3" });
function startEdit() {
  const s = data.value!.schedule;
  form.startDay = String(s.startDay);
  form.maxCount = String(s.maxCount);
  form.gapDays = String(s.gapDays);
  saveError.value = "";
  editing.value = true;
}
async function saveSettings(body: Record<string, unknown>, key: string) {
  saving.value = key;
  saveError.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/collections/settings`, { method: "PUT", body });
    await refresh();
    return true;
  }
  catch (e: unknown) {
    saveError.value = (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "Could not save. Please try again.";
    return false;
  }
  finally {
    saving.value = null;
  }
}
async function saveSchedule() {
  if (await saveSettings({ reminderStartDay: Number(form.startDay), reminderMaxCount: Number(form.maxCount), reminderGapDays: Number(form.gapDays) }, "schedule")) editing.value = false;
}
async function setPause(pause: "week" | "off" | null) {
  if (await saveSettings({ pause }, pause ?? "resume")) pauseOpen.value = false;
}
const receiptError = ref("");
async function toggleReceipts() {
  const next = !data.value!.schedule.thankYouReceipts;
  receiptError.value = "";
  if (!(await saveSettings({ thankYouReceipts: next }, "receipts"))) receiptError.value = saveError.value;
  saveError.value = "";
}
const stopping = ref<number | null>(null);
async function setStopped(memberId: number, stopped: boolean) {
  stopping.value = memberId;
  try {
    await $fetch(`/api/orgs/${orgId.value}/members/${memberId}/reminders`, { method: "PUT", body: { stopped } });
    await refresh();
  }
  finally {
    stopping.value = null;
  }
}

const items = computed(() => data.value?.reminders ?? []);
function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}
function payPageText(p: NonNullable<Reminder["payPage"]>) {
  let t = p.firstOpenAt ? ` ${dayText(p.firstOpenAt)}, ${time(p.firstOpenAt)}` : "";
  if (p.opens > 1) t += ` (${p.opens} times)`;
  if (!p.payTaps && p.upiOpens) t += " · UPI app opened";
  return t;
}
const funnelSteps = computed(() => {
  const f = data.value?.payLinkFunnel;
  if (!f) return [];
  return [
    { label: "Read the reminder", value: f.read, bar: "bg-sky-500" },
    { label: "Opened the pay link", value: f.opened, bar: "bg-primary-500" },
    { label: "Opened their UPI app", value: f.upi, bar: "bg-primary-600" },
    { label: "Paid", value: f.paid, bar: "bg-emerald-600" },
  ];
});
const inTrial = computed(() => data.value?.period.kind === "trial" && !!data.value?.trialUntil);
const left = computed(() => data.value?.usage ? data.value.usage.limit - data.value.usage.used : 0);

type FilterKey = "all" | "says" | "paid" | "replied" | "unpaid" | "failed";
const filter = ref<FilterKey>("all");
const open = ref<number | null>(null);
const matches = (r: Reminder, f: FilterKey) =>
  f === "all"
  || (f === "says" && !!r.saysPaidAt)
  // Same rule as the "Paid after a reminder" card: a reminder that never reached them doesn't count.
  || (f === "paid" && !!r.paidAfter && r.status !== "failed")
  || (f === "replied" && r.replies.length > 0)
  || (f === "unpaid" && !r.paidAfter && !r.saysPaidAt && r.status !== "failed")
  || (f === "failed" && r.status === "failed");
const LABELS: Record<FilterKey, string> = { all: "All", says: "Says paid, confirm", paid: "Paid", replied: "Replied", unpaid: "Not paid", failed: "Failed" };
const filters = computed(() => (Object.keys(LABELS) as FilterKey[])
  .map(key => ({ key, label: LABELS[key], count: items.value.filter(r => matches(r, key)).length }))
  .filter(f => f.key === "all" || f.count > 0 || filter.value === f.key));
const shown = computed(() => items.value.filter(r => matches(r, filter.value)));

const IST = "Asia/Kolkata";
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: IST });
function dayText(iso: string) {
  const k = dayKey(iso);
  if (k === dayKey(new Date().toISOString())) return "today";
  if (k === dayKey(new Date(Date.now() - 86400000).toISOString())) return "yesterday";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST });
}
const days = computed(() => {
  const groups = new Map<string, Reminder[]>();
  for (const r of shown.value) {
    const k = dayKey(r.createdAt);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  return [...groups].map(([date, list]) => {
    const d = dayText(`${date}T12:00:00+05:30`);
    return { date, items: list, label: d === "today" ? "Today" : d === "yesterday" ? "Yesterday" : new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: IST }) };
  });
});

function time(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: IST });
}
function shortDate(d: string) {
  return new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST });
}
function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? "").join("") || "?";
}
function tick(r: Reminder) {
  if (r.channel !== "whatsapp_api") return { label: "Sent from your WhatsApp", cls: "" };
  return ({
    read: { label: "✓✓ Read", cls: "font-semibold text-sky-700" },
    delivered: { label: "✓✓ Delivered", cls: "" },
    sent: { label: "✓ Waiting", cls: "" },
    failed: { label: "Not delivered", cls: "font-semibold text-red-700" },
  } as Record<string, { label: string; cls: string }>)[r.status] ?? { label: r.status, cls: "" };
}
function failText(e: string | null) {
  if (!e) return "Failed";
  if (e.startsWith("131026")) return "Failed · number not on WhatsApp";
  if (e.includes("Too many subrequests")) return "Not sent · we'll try again";
  return "Failed · couldn't deliver";
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function waFormat(s: string) {
  return esc(s).replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>").replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, "$1<em>$2</em>");
}
</script>
