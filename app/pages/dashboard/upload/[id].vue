<template>
  <div class="mx-auto max-w-xl space-y-5 p-4 lg:p-6">
    <!-- Still loading: live steps and a progress bar -->
    <section v-if="!upload || isOpen" class="rounded-[32px] border border-slate-200 bg-white p-6 sm:p-8" aria-live="polite">
      <div class="flex items-center gap-4">
        <span class="relative flex h-14 w-14 shrink-0 items-center justify-center">
          <span class="absolute inset-0 animate-spin rounded-full border-4 border-primary-100 border-t-primary-600" aria-hidden="true" />
          <svg class="h-6 w-6 text-primary-700" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14.5" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20" /><path d="M8 7h8M8 11h6" /></svg>
        </span>
        <div class="min-w-0">
          <h1 class="text-2xl font-extrabold tracking-tight text-slate-800">{{ headline }}</h1>
          <p class="text-sm text-slate-600">{{ subline }}</p>
        </div>
      </div>

      <div class="mt-6 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" :aria-valuenow="Math.round(progress)" aria-valuemin="0" aria-valuemax="100">
        <div class="h-full rounded-full bg-primary-600 transition-[width] duration-1000 ease-out" :style="{ width: `${progress}%` }" />
      </div>
      <p class="mt-2 text-right text-xs font-semibold text-slate-600">{{ elapsedLabel }}</p>

      <ol class="mt-4 space-y-3">
        <li v-for="(s, i) in steps" :key="i" class="flex items-center gap-3">
          <span
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
            :class="s.state === 'done' ? 'bg-primary-600 text-white' : s.state === 'active' ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-500'"
          >
            <svg v-if="s.state === 'done'" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
            <span v-else-if="s.state === 'active'" class="h-2.5 w-2.5 animate-pulse rounded-full bg-primary-600" aria-hidden="true" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          <span :class="s.state === 'todo' ? 'text-slate-600' : 'font-semibold text-slate-800'">{{ s.label }}</span>
        </li>
      </ol>

      <p v-if="slow" class="mt-6 rounded-2xl bg-accent-100 p-4 text-sm text-slate-800">
        This one is taking longer than usual. You can leave this page: your {{ t.membersLower }} will be on Home when it's done, and we'll email you if anything needs you.
      </p>
      <p v-else class="mt-6 text-sm text-slate-600">
        Keep this page open. It moves on by itself as soon as your {{ t.membersLower }} are in.
      </p>
    </section>

    <!-- Couldn't read it -->
    <section v-else-if="upload.status === 'failed'" class="rounded-[32px] border border-slate-200 bg-white p-6 sm:p-8">
      <span class="flex h-14 w-14 items-center justify-center rounded-full bg-accent-100 text-accent-700">
        <svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>
      </span>
      <h1 class="mt-4 text-2xl font-extrabold tracking-tight text-slate-800">We couldn't read this one</h1>
      <p class="mt-2 text-slate-700">{{ upload.message || "Please try a clearer photo, an Excel sheet or a pasted list." }}</p>
      <div class="mt-6 flex flex-wrap gap-3">
        <NuxtLink to="/dashboard/upload" class="app-pill-btn">Try again</NuxtLink>
        <a v-if="waLink" :href="waLink" target="_blank" rel="noopener" class="app-pill-btn app-pill-btn--ghost">Send on WhatsApp</a>
      </div>
    </section>

    <!-- Done: show what we added, then the one next step -->
    <template v-else>
      <section class="rounded-[32px] bg-primary-600 p-6 text-white sm:p-8">
        <span class="flex h-14 w-14 items-center justify-center rounded-full bg-white text-primary-700">
          <svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
        </span>
        <h1 class="mt-4 text-3xl font-extrabold leading-tight tracking-tight">
          {{ loadedCount }} {{ loadedCount === 1 ? t.memberLower : t.membersLower }} added
        </h1>
        <p v-if="plans.length" class="mt-1 text-primary-100">
          {{ plans.length === 1 ? "Plan" : "Plans" }}: {{ plans.map(planLabel).join(", ") }}
        </p>
        <p v-if="doneIn" class="mt-1 text-sm text-primary-100">Done in {{ doneIn }}.</p>

        <div v-if="names.length" class="mt-5">
          <p class="text-sm font-semibold text-primary-100">From your list</p>
          <ul class="mt-2 flex flex-wrap gap-2">
            <li v-for="n in names" :key="n" class="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">{{ n }}</li>
            <li v-if="loadedCount > names.length" class="rounded-full px-1 py-1 text-sm font-semibold text-primary-100">and {{ loadedCount - names.length }} more</li>
          </ul>
        </div>
      </section>

      <!-- Something is missing: say exactly what and how to finish -->
      <section v-if="gaps.length" class="rounded-[32px] bg-accent-100 p-6 sm:p-8">
        <p class="text-sm font-semibold text-accent-700">One step left</p>
        <h2 class="mt-1 text-xl font-extrabold tracking-tight text-slate-800">Your list didn't have everything we need to send reminders</h2>
        <ul class="mt-3 space-y-1.5 text-slate-800">
          <li v-for="g in gaps" :key="g" class="flex gap-2"><span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-500" aria-hidden="true" />{{ g }}</li>
        </ul>
        <details v-if="problems.length" class="mt-3">
          <summary class="cursor-pointer text-sm font-semibold text-slate-700">{{ problems.length }} {{ problems.length === 1 ? "note" : "notes" }} from your list</summary>
          <ul class="mt-2 space-y-1 text-sm text-slate-700">
            <li v-for="(p, i) in problems" :key="i"><span class="font-semibold">{{ p.name || "Unnamed row" }}:</span> {{ p.reason }}</li>
          </ul>
        </details>
        <p class="mt-4 text-sm text-slate-700">Send each {{ t.memberLower }}'s phone number and next fee date in any format, a photo, Excel or a typed list, and we'll fill them in.</p>
        <div class="mt-5 flex flex-wrap gap-3">
          <NuxtLink to="/dashboard/upload" class="app-pill-btn">Send phones and due dates</NuxtLink>
          <a v-if="waLink" :href="waLink" target="_blank" rel="noopener" class="app-pill-btn app-pill-btn--ghost">Send on WhatsApp</a>
        </div>
        <p class="mt-4 text-sm text-slate-600">
          Or <NuxtLink to="/dashboard/members?filter=action-required" class="font-semibold text-primary-700 hover:underline">add them myself</NuxtLink>
          · <NuxtLink to="/dashboard" class="font-semibold text-primary-700 hover:underline">go to Home</NuxtLink>
        </p>
      </section>

      <!-- All there -->
      <section v-else class="rounded-[32px] border border-slate-200 bg-white p-6 sm:p-8">
        <h2 class="text-xl font-extrabold tracking-tight text-slate-800">
          {{ dueNow > 0 ? `${dueNow} ${dueNow === 1 ? "person needs" : "people need"} to pay now` : "You're all set" }}
        </h2>
        <p class="mt-1 text-slate-600">
          {{ dueNow > 0 ? "Remind them on WhatsApp with a pay link to your UPI." : "We'll show you here every morning who has to pay, a few days before they're due." }}
        </p>
        <div class="mt-5 flex flex-wrap gap-3">
          <NuxtLink v-if="dueNow > 0" to="/dashboard/collections" class="app-pill-btn">See who needs to pay</NuxtLink>
          <NuxtLink to="/dashboard" class="app-pill-btn" :class="dueNow > 0 ? 'app-pill-btn--ghost' : ''">Go to Home</NuxtLink>
        </div>
        <details v-if="problems.length" class="mt-4">
          <summary class="cursor-pointer text-sm font-semibold text-slate-700">{{ problems.length }} {{ problems.length === 1 ? "note" : "notes" }} from your list</summary>
          <ul class="mt-2 space-y-1 text-sm text-slate-700">
            <li v-for="(p, i) in problems" :key="i"><span class="font-semibold">{{ p.name || "Unnamed row" }}:</span> {{ p.reason }}</li>
          </ul>
        </details>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "dashboard", middleware: "org-required" });
useHead({ title: "Adding your list - MemberBook" });

interface Problem { name?: string | null; reason: string }
interface Plan { name: string; price: number; durationType: string; durationValue: number }
interface UploadDetail {
  id: number;
  status: "pending" | "processing" | "done" | "failed";
  files: { name: string; type: string }[];
  hasText: boolean;
  result: { plansCreated: number; membersLoaded: number; membersWithoutDueDate: number; dueNow: number; skipped: Problem[]; warnings?: Problem[] } | null;
  message: string | null;
  createdAt: string;
  claimedAt: string | null;
  processedAt: string | null;
  now: string;
  loaded: { names: string[]; members: number; withoutPhone: number; plans: Plan[] } | null;
}

const route = useRoute();
const { orgId, currentOrg } = useOrg();
const t = useTerminology();
const { formatCurrency } = useFormatCurrency();
const { whatsappLink } = useSupport();

const { data: upload, refresh } = await useFetch<UploadDetail>(() => `/api/orgs/${orgId.value}/uploads/${route.params.id}`);

const isOpen = computed(() => upload.value?.status === "pending" || upload.value?.status === "processing");

// Time since the owner pressed Send, measured against the server's clock.
const clockSkew = ref(0);
const nowMs = ref(Date.now());
watch(upload, (u) => {
  if (u?.now) clockSkew.value = new Date(u.now).getTime() - Date.now();
}, { immediate: true });
const elapsed = computed(() => {
  if (!upload.value) return 0;
  return Math.max(0, (nowMs.value + clockSkew.value - new Date(upload.value.createdAt).getTime()) / 1000);
});

// Most lists finish in 30 to 60 seconds. The bar eases towards 95% over about
// a minute and a half, and only fills once the server says it's done.
const progress = computed(() => {
  if (!upload.value) return 5;
  if (!isOpen.value) return 100;
  const eased = 95 * (1 - Math.exp(-elapsed.value / 35));
  const floor = upload.value.status === "processing" ? 35 : 5;
  return Math.max(floor, Math.min(95, eased));
});
const slow = computed(() => elapsed.value > 240);

const what = computed(() => {
  const f = upload.value?.files ?? [];
  if (!f.length) return "your list";
  if (f.every(x => x.type.startsWith("image/"))) return f.length === 1 ? "your photo" : "your photos";
  return f.length === 1 ? "your file" : "your files";
});

const steps = computed(() => {
  const s = upload.value?.status;
  const reading = s === "processing" || elapsed.value > 2;
  const adding = s === "processing" && elapsed.value > 20;
  return [
    { label: `Got ${what.value}`, state: "done" },
    { label: `Reading names, plans and dates`, state: adding ? "done" : reading ? "active" : "todo" },
    { label: `Adding your ${t.value.membersLower}`, state: adding ? "active" : "todo" },
    { label: "Showing you what we found", state: "todo" },
  ] as const;
});

const headline = computed(() => (elapsed.value > 75 ? "Almost there…" : `Reading ${what.value}…`));
const subline = computed(() => (elapsed.value > 75 ? "Big lists take a little longer." : "This usually takes under a minute."));
const elapsedLabel = computed(() => {
  const s = Math.floor(elapsed.value);
  return s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`;
});

// Ask the server every 3 seconds while it's working; tick the clock every second.
let poll: ReturnType<typeof setInterval> | undefined;
let tick: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  tick = setInterval(() => { nowMs.value = Date.now(); }, 1000);
  poll = setInterval(() => {
    if (isOpen.value) refresh();
    else clearInterval(poll);
  }, 3000);
});
onBeforeUnmount(() => {
  clearInterval(poll);
  clearInterval(tick);
});
// Home, Members and Fees due read cached data; refresh it once the load lands.
watch(isOpen, (open, was) => {
  if (was && !open) refreshNuxtData();
});

const loadedCount = computed(() => upload.value?.loaded?.members ?? upload.value?.result?.membersLoaded ?? 0);
const names = computed(() => (upload.value?.loaded?.names ?? []).slice(0, 6));
const plans = computed(() => upload.value?.loaded?.plans ?? []);
const dueNow = computed(() => upload.value?.result?.dueNow ?? 0);
const problems = computed(() => [...(upload.value?.result?.skipped ?? []), ...(upload.value?.result?.warnings ?? [])]);

const gaps = computed(() => {
  const out: string[] = [];
  const n = loadedCount.value;
  const noDate = upload.value?.result?.membersWithoutDueDate ?? 0;
  const noPhone = upload.value?.loaded?.withoutPhone ?? 0;
  const who = (k: number) => (k >= n ? `any of the ${n}` : `${k} of the ${n}`);
  if (noDate > 0) out.push(`No fee due date for ${who(noDate)} ${t.value.membersLower}, so we can't tell who has to pay`);
  if (noPhone > 0) out.push(`No phone number for ${who(noPhone)}, so they can't get WhatsApp reminders`);
  return out;
});

const doneIn = computed(() => {
  const u = upload.value;
  if (!u?.processedAt) return "";
  const s = Math.round((new Date(u.processedAt).getTime() - new Date(u.createdAt).getTime()) / 1000);
  if (s <= 0 || s > 3600) return "";
  return s < 60 ? `${s} seconds` : `${Math.round(s / 60)} min`;
});

function planLabel(p: Plan) {
  return `${p.name} ${formatCurrency(p.price)}`;
}

const waLink = computed(() => whatsappLink(
  `Hi MemberBook team, here are the phone numbers and fee dates for ${currentOrg.value?.name ?? "my business"}.`,
));
</script>
