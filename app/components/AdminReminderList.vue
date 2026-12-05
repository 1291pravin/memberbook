<template>
  <AppCard id="reminders">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-sm font-medium text-slate-700">WhatsApp fee reminders</h3>
      <div v-if="items.length" class="flex flex-wrap gap-1.5">
        <button
          v-for="f in filters"
          :key="f.key"
          type="button"
          class="inline-flex min-h-8 items-center rounded-md border px-2.5 text-xs font-medium"
          :class="filter === f.key ? 'border-primary-200 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-700 hover:bg-slate-50'"
          @click="filter = f.key"
        >
          {{ f.label }} · {{ f.count }}
        </button>
      </div>
    </div>

    <div v-if="pending && !data" class="space-y-2">
      <div v-for="n in 3" :key="n" class="h-12 animate-pulse rounded-lg bg-slate-50" />
    </div>
    <p v-else-if="error" class="text-sm text-red-700">Could not load reminders.</p>
    <p v-else-if="!items.length" class="text-sm text-slate-600">No fee reminders sent yet.</p>

    <template v-else>
      <p class="mb-3 text-xs text-slate-600">
        {{ summary }}. Tap a reminder to read the message.
      </p>
      <p v-if="!shown.length" class="text-sm text-slate-600">Nothing here.</p>
      <div v-for="day in days" :key="day.date" class="mb-4 last:mb-0">
        <p class="sticky top-0 z-10 bg-white py-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{{ day.label }} · {{ day.items.length }}</p>
        <ul class="divide-y divide-slate-100 rounded-xl border border-slate-200">
          <li v-for="r in day.items" :key="r.id">
            <button type="button" class="flex w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-slate-50" :aria-expanded="open === r.id" @click="open = open === r.id ? null : r.id">
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-slate-800">{{ r.memberName }}</p>
                <p class="text-xs text-slate-600">
                  {{ time(r.createdAt) }} · {{ r.kind === "due" ? "Balance" : "Renewal" }} {{ formatRupees(r.amount) }} · {{ who(r) }}
                </p>
                <p v-if="r.replies.length || r.paidAfter || r.payPage" class="mt-1 flex flex-wrap gap-1.5">
                  <span v-if="r.payPage?.opens" class="rounded-md bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-800">Opened link{{ r.payPage.opens > 1 ? ` ×${r.payPage.opens}` : "" }}</span>
                  <span v-if="r.payPage?.payTaps" class="rounded-md bg-violet-100 px-1.5 py-0.5 text-xs font-medium text-violet-900">Tapped pay</span>
                  <span v-else-if="r.payPage?.upiOpens" class="rounded-md bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-800">UPI app auto-opened</span>
                  <span v-if="r.replies.length" class="rounded-md bg-sky-50 px-1.5 py-0.5 text-xs font-medium text-sky-800">Replied</span>
                  <span v-if="r.paidAfter" class="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-800">Paid {{ formatRupees(r.paidAfter.amount) }}</span>
                </p>
              </div>
              <span class="shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium" :class="STATUS[r.status]?.cls ?? 'bg-slate-100 text-slate-700'">
                {{ STATUS[r.status]?.label ?? r.status }}
              </span>
            </button>
            <div v-if="open === r.id" class="space-y-2 px-3 pb-3">
              <div class="rounded-xl rounded-tl-sm bg-[#e7f6e9] px-3 py-2 text-[13px] leading-relaxed text-slate-800">
                <p class="whitespace-pre-wrap break-words" v-html="waFormat(r.body)" />
                <p v-if="r.channel === 'whatsapp_api'" class="mt-2 border-t border-emerald-200 pt-1.5 text-center text-xs font-semibold text-sky-800">Pay now</p>
              </div>
              <p v-if="r.bodyRebuilt" class="text-xs text-slate-600">Rebuilt from the template: older reminders didn't store their exact text.</p>
              <p v-if="r.error" class="break-words text-xs text-red-700">{{ errorText(r.error) }}</p>
              <p class="text-xs text-slate-600">
                To {{ r.phoneLast4 ? `phone ending ${r.phoneLast4}` : "no valid phone" }} ·
                {{ r.channel === "whatsapp_api" ? (r.via === "own" ? "from their own WhatsApp number" : "from MemberBook's number") : "owner opened it in their own WhatsApp" }}
              </p>
              <div v-for="(m, i) in r.replies" :key="i" class="rounded-xl rounded-tr-sm bg-slate-100 px-3 py-2 text-[13px] text-slate-800">
                <p class="whitespace-pre-wrap break-words">{{ m.body }}</p>
                <p class="mt-1 text-xs text-slate-600">Reply · {{ formatDateTime(m.at) }}</p>
              </div>
              <p v-if="r.payPage" class="text-xs text-violet-800">
                Pay link: opened {{ r.payPage.opens }}×<template v-if="r.payPage.firstOpenAt"> (first {{ formatDateTime(r.payPage.firstOpenAt) }})</template>,
                UPI app opened {{ r.payPage.upiOpens }}×, pay taps {{ r.payPage.payTaps }}<template v-if="r.payPage.apps.length"> ({{ r.payPage.apps.join(", ") }})</template>
                <template v-if="r.payPage.device"> · {{ r.payPage.device === "ios" ? "iPhone" : r.payPage.device === "android" ? "Android" : "other device" }}</template>
              </p>
              <p v-if="r.paidAfter" class="text-xs text-emerald-800">Payment of {{ formatRupees(r.paidAfter.amount) }} recorded {{ formatDateTime(r.paidAfter.at) }}.</p>
            </div>
          </li>
        </ul>
      </div>
    </template>
  </AppCard>
</template>

<script setup lang="ts">
interface Reminder {
  id: number;
  createdAt: string;
  memberName: string;
  phoneLast4: string | null;
  kind: string;
  channel: string;
  via: string | null;
  status: string;
  error: string | null;
  sentBy: string | null;
  amount: number;
  body: string;
  bodyRebuilt: boolean;
  replies: Array<{ at: string; body: string }>;
  paidAfter: { at: string; amount: number } | null;
  payPage: { opens: number; firstOpenAt: string | null; upiOpens: number; payTaps: number; apps: string[]; device: string | null } | null;
}

const props = defineProps<{ orgId: number }>();
const { formatRupees, formatDateTime } = useAdmin();

const { data, pending, error } = useLazyFetch<{ reminders: Reminder[] }>(() => `/api/admin/businesses/${props.orgId}/reminders`, { server: false });
const items = computed(() => data.value?.reminders ?? []);

const STATUS: Record<string, { label: string; cls: string }> = {
  read: { label: "Read", cls: "bg-sky-50 text-sky-800" },
  delivered: { label: "Delivered", cls: "bg-emerald-50 text-emerald-800" },
  sent: { label: "Sent", cls: "bg-slate-100 text-slate-700" },
  failed: { label: "Failed", cls: "bg-red-50 text-red-700" },
  opened: { label: "Tap-to-send", cls: "bg-amber-50 text-amber-800" },
};

type FilterKey = "all" | "failed" | "replied" | "opened" | "paid";
const filter = ref<FilterKey>("all");
const open = ref<number | null>(null);
const matches = (r: Reminder, f: FilterKey) =>
  f === "all" || (f === "failed" && r.status === "failed") || (f === "replied" && r.replies.length > 0)
  || (f === "opened" && !!r.payPage?.opens) || (f === "paid" && !!r.paidAfter);
const filters = computed(() => (["all", "failed", "replied", "opened", "paid"] as FilterKey[])
  .map(key => ({ key, label: { all: "All", failed: "Failed", replied: "Replied", opened: "Opened link", paid: "Paid after" }[key], count: items.value.filter(r => matches(r, key)).length }))
  .filter(f => f.key === "all" || f.count > 0 || filter.value === f.key));
const shown = computed(() => items.value.filter(r => matches(r, filter.value)));

const IST = "Asia/Kolkata";
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: IST });
const days = computed(() => {
  const groups = new Map<string, Reminder[]>();
  for (const r of shown.value) {
    const k = dayKey(r.createdAt);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const today = dayKey(new Date().toISOString());
  const yesterday = dayKey(new Date(Date.now() - 86400000).toISOString());
  return [...groups].map(([date, list]) => ({
    date,
    items: list,
    label: date === today ? "Today" : date === yesterday ? "Yesterday" : new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: IST }),
  }));
});

const summary = computed(() => {
  const auto = items.value.filter(r => r.channel === "whatsapp_api");
  const count = (s: string) => auto.filter(r => r.status === s).length;
  const parts = [`${auto.length} sent by WhatsApp`];
  if (auto.length) parts.push(`${count("read")} read`, `${count("delivered")} delivered`, `${count("failed")} failed`);
  const opened = items.value.filter(r => r.payPage?.opens).length;
  const tapped = items.value.filter(r => r.payPage?.payTaps).length;
  if (opened) parts.push(`${opened} opened the pay link`, `${tapped} tapped pay`);
  const taps = items.value.length - auto.length;
  if (taps) parts.push(`${taps} tap-to-send`);
  return parts.join(", ");
});

function time(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: IST });
}
function who(r: Reminder) {
  if (r.channel !== "whatsapp_api") return `by ${r.sentBy || "owner"}`;
  return r.sentBy ? `sent by ${r.sentBy}` : "automatic";
}
function errorText(e: string) {
  if (e.includes("Too many subrequests")) return "Not sent: our daily job hit Cloudflare's per-run limit.";
  if (e.startsWith("131026")) return "Not delivered: this number isn't on WhatsApp or can't receive business messages (131026).";
  return e;
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** WhatsApp's *bold* and _italic_ on escaped text. */
function waFormat(s: string) {
  return esc(s).replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>").replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, "$1<em>$2</em>");
}
</script>
