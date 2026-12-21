<template>
  <div class="space-y-5">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold text-slate-900">Traffic</h1>
        <p class="mt-1 text-sm text-slate-600">Who is on memberbook.in now, where visitors come from, and what they turn into.</p>
      </div>
      <button
        type="button"
        class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100"
        aria-label="Refresh"
        @click="refresh()"
      >
        <svg class="h-[18px] w-[18px]" :class="{ 'animate-spin': pending }" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
        </svg>
      </button>
    </div>

    <div v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      Could not load traffic. Tap refresh to try again.
    </div>

    <!-- Right now -->
    <section class="admin-glow rounded-xl border border-slate-200 p-4 sm:p-5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
          <span class="relative flex h-2.5 w-2.5">
            <span v-if="live?.active5" class="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-600 opacity-60" />
            <span class="relative inline-flex h-2.5 w-2.5 rounded-full" :class="live?.active5 ? 'bg-green-600' : 'bg-slate-400'" />
          </span>
          Right now
        </h2>
        <span v-if="live" class="text-xs text-slate-600">Updated {{ timeOf(live.at) }} · every 30 s</span>
      </div>
      <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div v-for="k in liveKpis" :key="k.label">
          <p class="text-[13px] text-slate-600">{{ k.label }}</p>
          <p class="mt-0.5 text-[26px] font-semibold leading-tight tracking-tight text-slate-900">
            <span v-if="k.value === null" class="inline-block h-6 w-10 animate-pulse rounded bg-slate-100 align-middle" />
            <template v-else>{{ k.value }}</template>
          </p>
          <p class="text-xs text-slate-600">{{ k.sub }}</p>
        </div>
      </div>

      <template v-if="live?.hourly.length">
        <p class="mt-5 text-[13px] font-medium text-slate-700">Today by hour (IST)</p>
        <div class="mt-2 flex h-20 items-end gap-[3px]" role="img" :aria-label="`Visitors per hour today: ${live.hourly.map(h => h.visitors).join(', ')}`">
          <div v-for="h in live.hourly" :key="h.hour" class="flex flex-1 flex-col justify-end" :title="`${hourLabel(h.hour)}: ${h.visitors} visitors, ${h.india} in India`">
            <div class="flex w-full flex-col justify-end overflow-hidden rounded-t-[3px] bg-slate-300" :style="{ height: `${Math.max(2, (h.visitors / maxHour) * 72)}px` }">
              <div class="w-full bg-primary-500" :style="{ height: `${h.visitors ? (h.india / h.visitors) * 100 : 0}%` }" />
            </div>
          </div>
        </div>
        <div class="mt-1 flex justify-between text-[11px] text-slate-500">
          <span>12 AM</span>
          <span><span class="inline-block h-2 w-2 rounded-sm bg-primary-500 align-middle" /> India · <span class="inline-block h-2 w-2 rounded-sm bg-slate-300 align-middle" /> abroad</span>
          <span>{{ hourLabel(live.hourly[live.hourly.length - 1]!.hour) }}</span>
        </div>
      </template>
    </section>

    <!-- App and link pages: tracked, but not counted as website visitors -->
    <section v-if="data?.appPages?.length" class="rounded-xl border border-slate-200 bg-white">
      <h2 class="px-4 pt-4 text-[15px] font-semibold text-slate-900 sm:px-5">App and link pages, last 7 days</h2>
      <p class="px-4 text-xs text-slate-600 sm:px-5">Dashboard, invite, pay, receipt and review links. Not in the visitor numbers.</p>
      <ul class="mt-2 divide-y divide-slate-100">
        <li v-for="a in data.appPages" :key="a.path" class="flex items-center gap-3 px-4 py-2 sm:px-5">
          <span class="min-w-0 flex-1 truncate text-sm text-slate-800">{{ a.path }}</span>
          <span class="shrink-0 text-xs tabular-nums text-slate-600">{{ formatNumber(a.views) }} views · {{ formatNumber(a.visitors) }} people</span>
        </li>
      </ul>
    </section>

    <div class="grid gap-5 xl:grid-cols-2">
      <!-- Latest page views -->
      <section class="rounded-xl border border-slate-200 bg-white">
        <h2 class="px-4 pt-4 text-[15px] font-semibold text-slate-900 sm:px-5">Latest page views today</h2>
        <ul v-if="live?.feed.length" class="mt-2 divide-y divide-slate-100">
          <li v-for="(v, i) in live.feed" :key="i" class="flex items-start gap-3 px-4 py-2.5 sm:px-5">
            <span class="w-14 shrink-0 pt-0.5 text-xs tabular-nums text-slate-600">{{ timeOf(v.at) }}</span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm text-slate-800">
                {{ v.path }}
                <span v-if="v.landing" class="ml-1 rounded bg-primary-50 px-1 text-[11px] font-medium text-primary-700">arrived</span>
              </p>
              <p class="truncate text-xs text-slate-600">
                {{ [v.source, v.city || v.country, v.device].filter(Boolean).join(" · ") || "Unknown" }}
              </p>
            </div>
          </li>
        </ul>
        <p v-else-if="live" class="px-4 py-6 text-sm text-slate-600 sm:px-5">No visits yet today.</p>
        <div v-else class="m-4 h-40 animate-pulse rounded-lg bg-slate-50" />
      </section>

      <!-- Last 28 days -->
      <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-[15px] font-semibold text-slate-900">Visitors, last 28 days</h2>
          <NuxtLink to="/admin/analytics" class="text-sm font-medium text-primary-700">Sources</NuxtLink>
        </div>
        <template v-if="data?.daily.length">
          <p class="mt-1 text-sm text-slate-600">
            {{ formatNumber(sum(data.daily, 'visitors')) }} visitor-days, {{ pct(sum(data.daily, 'india'), sum(data.daily, 'visitors')) }} in India
          </p>
          <div class="mt-3 flex h-28 items-end gap-[3px]" role="img" :aria-label="`Daily visitors, last 28 days`">
            <div v-for="d in data.daily" :key="d.day" class="flex flex-1 flex-col justify-end" :title="`${shortDay(d.day)}: ${d.visitors} visitors, ${d.india} in India`">
              <div class="flex w-full flex-col justify-end overflow-hidden rounded-t-[3px] bg-slate-300" :style="{ height: `${Math.max(2, (d.visitors / maxDaily) * 104)}px` }">
                <div class="w-full bg-primary-500" :style="{ height: `${d.visitors ? (d.india / d.visitors) * 100 : 0}%` }" />
              </div>
            </div>
          </div>
          <div class="mt-1 flex justify-between text-[11px] text-slate-500">
            <span>{{ shortDay(data.daily[0]!.day) }}</span>
            <span><span class="inline-block h-2 w-2 rounded-sm bg-primary-500 align-middle" /> India · <span class="inline-block h-2 w-2 rounded-sm bg-slate-300 align-middle" /> abroad</span>
            <span>Today</span>
          </div>
          <p v-if="data.totals" class="mt-3 text-xs text-slate-600">
            {{ formatNumber(data.totals.visitors) }} visitors since tracking started on {{ shortDay(data.totals.since) }}.
          </p>
        </template>
        <div v-else-if="pending" class="mt-3 h-32 animate-pulse rounded-lg bg-slate-50" />
      </section>
    </div>

    <!-- Google search -->
    <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 class="text-[15px] font-semibold text-slate-900">Google search, last 28 days</h2>
      <template v-if="data?.google">
        <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div v-for="k in googleKpis" :key="k.label" class="rounded-lg bg-slate-50 p-3">
            <p class="text-xs text-slate-600">{{ k.label }}</p>
            <p class="mt-1 text-xl font-semibold text-slate-900">{{ k.value }}</p>
          </div>
        </div>
        <div class="mt-4 flex h-24 items-end gap-[3px]" role="img" aria-label="Google clicks and impressions per day">
          <div v-for="d in data.google.days" :key="d.key" class="relative flex flex-1 flex-col justify-end" :title="`${shortDay(d.key)}: ${d.clicks} clicks, ${d.impressions} shown`">
            <div class="w-full rounded-t-[3px] bg-slate-300" :style="{ height: `${Math.max(2, (d.impressions / maxImpr) * 88)}px` }" />
            <div class="absolute bottom-0 w-full rounded-t-[3px] bg-primary-500" :style="{ height: `${d.clicks ? Math.max(3, (d.clicks / maxClicks) * 40) : 0}px` }" />
          </div>
        </div>
        <div class="mt-1 flex justify-between text-[11px] text-slate-500">
          <span>{{ shortDay(data.google.startDate) }}</span>
          <span><span class="inline-block h-2 w-2 rounded-sm bg-primary-500 align-middle" /> clicks · <span class="inline-block h-2 w-2 rounded-sm bg-slate-300 align-middle" /> times shown</span>
          <span>{{ shortDay(data.google.endDate) }}</span>
        </div>

        <div class="mt-5 grid gap-5 lg:grid-cols-2">
          <div v-for="list in googleLists" :key="list.title">
            <p class="text-[13px] font-medium text-slate-700">{{ list.title }}</p>
            <ul class="mt-2 divide-y divide-slate-100 text-sm">
              <li v-for="r in list.rows" :key="r.key" class="flex items-center gap-3 py-2">
                <span class="min-w-0 flex-1 truncate text-slate-800" :title="r.key">{{ list.label(r.key) }}</span>
                <span class="shrink-0 text-right text-xs tabular-nums text-slate-600">
                  <span class="font-semibold text-slate-900">{{ r.clicks }}</span> clicks · {{ formatNumber(r.impressions) }} shown · #{{ r.position.toFixed(1) }}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </template>
      <p v-else-if="data && !data.googleConfigured" class="mt-2 text-sm text-slate-600">
        Not connected yet. Add the Search Console key (secret NUXT_GSC_SERVICE_ACCOUNT in Cloudflare) and clicks, top pages and top searches show here.
      </p>
      <p v-else-if="data" class="mt-2 text-sm text-slate-600">Search Console didn't answer. Tap refresh to try again.</p>
      <div v-else class="mt-3 h-32 animate-pulse rounded-lg bg-slate-50" />
    </section>

    <div class="grid gap-5 xl:grid-cols-2">
      <!-- Where -->
      <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 class="text-[15px] font-semibold text-slate-900">Where visitors are, last 28 days</h2>
        <template v-if="data">
          <div class="mt-3 space-y-2">
            <div v-for="g in data.geo.slice(0, 8)" :key="g.place" class="flex items-center gap-3 text-sm">
              <span class="w-28 shrink-0 truncate" :class="g.place === 'Outside India' ? 'text-slate-600' : 'text-slate-800'">{{ g.place }}</span>
              <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div class="h-full rounded-full" :class="g.place === 'Outside India' ? 'bg-slate-400' : 'bg-primary-500'" :style="{ width: `${(g.visitors / maxGeo) * 100}%` }" />
              </div>
              <span class="w-9 text-right tabular-nums text-slate-700">{{ g.visitors }}</span>
            </div>
          </div>
          <p class="mt-5 text-[13px] font-medium text-slate-700">Top cities in India</p>
          <div v-if="data.cities.length" class="mt-2 flex flex-wrap gap-1.5">
            <span v-for="c in data.cities" :key="`${c.city}-${c.region}`" class="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
              {{ c.city }} <span class="font-semibold text-slate-900">{{ c.visitors }}</span>
            </span>
          </div>
          <p v-else class="mt-1 text-sm text-slate-600">No Indian cities yet.</p>
        </template>
      </section>

      <!-- Funnel + cold email -->
      <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 class="text-[15px] font-semibold text-slate-900">From signup to paying</h2>
        <p class="mt-1 text-xs text-slate-600">All real businesses so far (ours and test ones left out).</p>
        <div v-if="data?.funnel" class="mt-3 space-y-2.5">
          <div v-for="(s, i) in funnelSteps" :key="s.label">
            <div class="flex items-baseline justify-between text-sm">
              <span class="text-slate-800">{{ s.label }}</span>
              <span class="tabular-nums text-slate-900"><span class="font-semibold">{{ s.n }}</span><span v-if="i" class="ml-1.5 text-xs text-slate-600">{{ pct(s.n, funnelSteps[i - 1]!.n) }}</span></span>
            </div>
            <div class="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full bg-primary-500" :style="{ width: `${(s.n / Math.max(1, funnelSteps[0]!.n)) * 100}%`, minWidth: s.n ? '4px' : '0' }" />
            </div>
          </div>
        </div>

        <div class="mt-6 flex items-center justify-between gap-2">
          <h2 class="text-[15px] font-semibold text-slate-900">Cold email</h2>
          <NuxtLink to="/admin/outreach" class="text-sm font-medium text-primary-700">Leads</NuxtLink>
        </div>
        <template v-if="data?.outreach">
          <div class="mt-3 grid grid-cols-3 gap-2 text-center">
            <div v-for="k in emailKpis" :key="k.label" class="rounded-lg bg-slate-50 px-2 py-2.5">
              <p class="text-lg font-semibold text-slate-900">{{ k.value }}</p>
              <p class="text-[11px] text-slate-600">{{ k.label }}</p>
            </div>
          </div>
          <div v-if="data.emailDaily.length" class="mt-3 flex h-12 items-end gap-[3px]" role="img" aria-label="Cold emails sent per day">
            <div v-for="d in data.emailDaily" :key="d.day" class="max-w-4 flex-1 rounded-t-[2px] bg-sky-500" :style="{ height: `${Math.max(2, (d.sent / maxEmail) * 44)}px` }" :title="`${shortDay(d.day)}: ${d.sent} sent`" />
          </div>
          <p v-if="data.emailDaily.length" class="mt-1 text-[11px] text-slate-500">First emails sent per day, last 5 weeks</p>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "admin", middleware: "admin" });
useHead({ title: "Traffic · Admin" });

interface LivePart {
  at: string;
  active5: number;
  active30: number;
  todayVisitors: number;
  todayIndia: number;
  todayViews: number;
  hourly: Array<{ hour: number; visitors: number; india: number }>;
  feed: Array<{ at: string; path: string; landing: boolean; source: string | null; city: string | null; country: string | null; device: string | null }>;
}
interface GoogleRow { key: string; clicks: number; impressions: number; ctr: number; position: number }
interface TrafficData {
  live: LivePart | null;
  geo: Array<{ place: string; visitors: number }>;
  cities: Array<{ city: string; region: string; visitors: number }>;
  daily: Array<{ day: string; visitors: number; india: number }>;
  totals: { visitors: number; since: string } | null;
  funnel: { signedUp: number; loaded: number; tried: number; paying: number } | null;
  outreach: { sent: number; queued: number; replied: number; unsubscribed: number; failed: number; clicked: number; signups: number } | null;
  emailDaily: Array<{ day: string; sent: number }>;
  google: { startDate: string; endDate: string; days: GoogleRow[]; pages: GoogleRow[]; queries: GoogleRow[] } | null;
  googleConfigured: boolean;
  appPages?: Array<{ path: string; views: number; visitors: number; lastAt: string }>;
}

const { formatNumber } = useAdmin();

const { data, pending, error, refresh } = useFetch<TrafficData>("/api/admin/traffic", { key: "admin-traffic", server: false, lazy: true });

// The "right now" part refreshes on its own every 30 seconds while the page is open.
const liveOverride = ref<LivePart | null>(null);
const live = computed(() => liveOverride.value ?? data.value?.live ?? null);
watch(data, () => { liveOverride.value = null; });
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  timer = setInterval(async () => {
    if (document.hidden) return;
    try {
      const r = await $fetch<{ live: LivePart }>("/api/admin/traffic", { query: { live: 1 } });
      liveOverride.value = r.live;
    }
    catch {
      // Keep the last numbers; the next tick tries again.
    }
  }, 30000);
});
onBeforeUnmount(() => clearInterval(timer));

const liveKpis = computed(() => {
  const l = live.value;
  return [
    { label: "Last 5 min", value: l ? formatNumber(l.active5) : null, sub: "visitors on the site" },
    { label: "Last 30 min", value: l ? formatNumber(l.active30) : null, sub: "visitors" },
    { label: "Today", value: l ? formatNumber(l.todayVisitors) : null, sub: l ? `${l.todayIndia} in India` : "" },
    { label: "Page views today", value: l ? formatNumber(l.todayViews) : null, sub: "since midnight IST" },
  ];
});

const googleKpis = computed(() => {
  const days = data.value?.google?.days ?? [];
  const clicks = days.reduce((s, d) => s + d.clicks, 0);
  const impressions = days.reduce((s, d) => s + d.impressions, 0);
  const position = impressions ? days.reduce((s, d) => s + d.position * d.impressions, 0) / impressions : 0;
  return [
    { label: "Clicks", value: formatNumber(clicks) },
    { label: "Times shown", value: formatNumber(impressions) },
    { label: "Click rate", value: impressions ? `${((clicks / impressions) * 100).toFixed(1)}%` : "–" },
    { label: "Average position", value: position ? position.toFixed(1) : "–" },
  ];
});
const googleLists = computed(() => [
  { title: "Top pages", rows: data.value?.google?.pages ?? [], label: (k: string) => k.replace(/^https?:\/\/(www\.)?memberbook\.in/, "") || "/" },
  { title: "Top searches", rows: data.value?.google?.queries ?? [], label: (k: string) => k },
]);

const funnelSteps = computed(() => {
  const f = data.value?.funnel;
  if (!f) return [];
  return [
    { label: "Signed up a business", n: f.signedUp },
    { label: "Loaded 5+ real members", n: f.loaded },
    { label: "Tried a paid plan", n: f.tried },
    { label: "Paying", n: f.paying },
  ];
});
const emailKpis = computed(() => {
  const o = data.value?.outreach;
  if (!o) return [];
  return [
    { label: "Sent", value: formatNumber(o.sent) },
    { label: "Real clicks", value: formatNumber(o.clicked) },
    { label: "Replied", value: formatNumber(o.replied) },
    { label: "Signups", value: formatNumber(o.signups) },
    { label: "Unsubscribed", value: formatNumber(o.unsubscribed) },
    { label: "Waiting", value: formatNumber(o.queued) },
  ];
});

const maxOf = (xs: number[]) => Math.max(1, ...xs);
const maxHour = computed(() => maxOf((live.value?.hourly ?? []).map(h => h.visitors)));
const maxDaily = computed(() => maxOf((data.value?.daily ?? []).map(d => d.visitors)));
const maxGeo = computed(() => maxOf((data.value?.geo ?? []).map(g => g.visitors)));
const maxEmail = computed(() => maxOf((data.value?.emailDaily ?? []).map(d => d.sent)));
const maxImpr = computed(() => maxOf((data.value?.google?.days ?? []).map(d => d.impressions)));
const maxClicks = computed(() => maxOf((data.value?.google?.days ?? []).map(d => d.clicks)));

function sum<T extends Record<string, unknown>>(rows: T[], key: keyof T) {
  return rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);
}
function pct(n: number, of: number) {
  return of ? `${Math.round((n / of) * 100)}%` : "0%";
}
function shortDay(day?: string) {
  if (!day) return "";
  return new Date(`${day.slice(0, 10)}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}
function hourLabel(h: number) {
  return h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`;
}
</script>
