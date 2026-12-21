<template>
  <div ref="root" class="relative w-full">
    <label class="admin-search flex h-10 items-center gap-2 rounded-lg px-3">
      <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="ADMIN_ICONS.search" />
      </svg>
      <span class="sr-only">Search businesses and pages</span>
      <input
        ref="input"
        v-model="q"
        type="search"
        autocomplete="off"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="open"
        aria-controls="admin-search-results"
        placeholder="Search a business, owner, phone or page"
        class="admin-search-input min-w-0 flex-1 bg-transparent text-sm outline-none"
        @focus="onFocus"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="choose(active)"
        @keydown.esc="close"
      >
      <kbd v-if="!q && showHint" class="admin-kbd hidden rounded px-1.5 py-0.5 text-[11px] font-medium sm:inline">Ctrl K</kbd>
    </label>

    <div
      v-if="open && q.trim()"
      id="admin-search-results"
      class="admin-popover absolute inset-x-0 top-12 z-50 max-h-[70vh] overflow-y-auto rounded-xl p-1.5"
      role="listbox"
    >
      <p v-if="loading && !results.length" class="px-3 py-3 text-sm admin-muted">Looking…</p>
      <template v-for="(r, i) in results" :key="r.key">
        <p v-if="i === 0 || results[i - 1]?.group !== r.group" class="admin-nav-group px-3 pb-1 pt-2">{{ r.group }}</p>
        <button
          type="button"
          role="option"
          :aria-selected="i === active"
          class="admin-search-row flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left"
          :class="{ 'admin-search-row--active': i === active }"
          @mouseenter="active = i"
          @click="choose(i)"
        >
          <span class="admin-search-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold">
            <svg v-if="r.icon" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path :d="r.icon" /></svg>
            <template v-else>{{ r.initial }}</template>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium admin-ink">{{ r.title }}</span>
            <span class="block truncate text-xs admin-muted">{{ r.detail }}</span>
          </span>
          <span v-if="r.tag" class="shrink-0 text-xs admin-muted">{{ r.tag }}</span>
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ autofocus?: boolean; showHint?: boolean }>(), { autofocus: false, showHint: true });
const emit = defineEmits<{ done: [] }>();

interface BusinessHit {
  id: number;
  name: string;
  type: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerWhatsapp: string | null;
  health: string;
  isTest: boolean;
}
interface Result {
  key: string;
  group: string;
  title: string;
  detail: string;
  tag?: string;
  icon?: string;
  initial?: string;
  to: string;
}

const HEALTH_WORD: Record<string, string> = {
  active: "Active",
  slipping: "Slipping",
  setting_up: "Setting up",
  new: "New",
  churned: "Churned",
  never_started: "Never started",
};

const root = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const q = ref("");
const open = ref(false);
const active = ref(0);
const loading = ref(false);
const businesses = ref<BusinessHit[] | null>(null);

async function loadBusinesses() {
  if (businesses.value || loading.value) return;
  loading.value = true;
  try {
    const res = await $fetch<{ businesses: BusinessHit[] }>("/api/admin/businesses", { query: { all: "1" } });
    businesses.value = res.businesses;
  }
  catch {
    businesses.value = [];
  }
  finally {
    loading.value = false;
  }
}

function onFocus() {
  open.value = true;
  loadBusinesses();
}

const results = computed<Result[]>(() => {
  const term = q.value.trim().toLowerCase();
  if (!term) return [];
  const digits = term.replace(/\D/g, "");
  const out: Result[] = [];

  const biz = (businesses.value ?? []).filter((b) => {
    const hay = `${b.name} ${b.ownerName ?? ""} ${b.ownerEmail ?? ""} ${b.type}`.toLowerCase();
    if (hay.includes(term)) return true;
    return digits.length >= 4 && (b.ownerWhatsapp ?? "").replace(/\D/g, "").includes(digits);
  });
  // Real businesses before test ones.
  biz.sort((a, b) => Number(a.isTest) - Number(b.isTest));
  for (const b of biz.slice(0, 6)) {
    out.push({
      key: `b${b.id}`,
      group: "Businesses",
      title: b.name,
      detail: [b.type, b.ownerName, b.ownerWhatsapp].filter(Boolean).join(" · "),
      tag: b.isTest ? "Test" : HEALTH_WORD[b.health] ?? b.health,
      initial: (b.name.trim()[0] ?? "?").toUpperCase(),
      to: `/admin/businesses/${b.id}`,
    });
  }
  if (biz.length > 6) {
    out.push({ key: "all", group: "Businesses", title: `See all ${biz.length} matches`, detail: "Open the Businesses list with this search", icon: ADMIN_ICONS.search, to: `/admin/businesses?q=${encodeURIComponent(q.value.trim())}` });
  }

  for (const p of ADMIN_NAV_ITEMS) {
    const hay = `${p.label} ${p.hint} ${p.keywords ?? ""}`.toLowerCase();
    if (term.split(/\s+/).every(w => hay.includes(w))) {
      out.push({ key: p.to, group: "Pages", title: p.label, detail: p.hint, icon: p.icon, to: p.to });
    }
  }
  return out;
});

watch(results, () => {
  active.value = 0;
});

function move(step: number) {
  const n = results.value.length;
  if (!n) return;
  open.value = true;
  active.value = (active.value + step + n) % n;
}

async function choose(i: number) {
  const r = results.value[i];
  if (!r) return;
  close();
  q.value = "";
  emit("done");
  await navigateTo(r.to);
}

function close() {
  open.value = false;
  input.value?.blur();
}

function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false;
}

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
    // Only the visible search box answers the shortcut.
    if (!input.value || input.value.offsetParent === null) return;
    e.preventDefault();
    input.value.focus();
  }
}

onMounted(() => {
  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onKey);
  if (props.autofocus) nextTick(() => input.value?.focus());
});
onBeforeUnmount(() => {
  document.removeEventListener("click", onDocClick);
  document.removeEventListener("keydown", onKey);
});
</script>
