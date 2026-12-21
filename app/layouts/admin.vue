<template>
  <div class="admin-shell min-h-screen lg:flex" :class="{ 'admin-night': night }">
    <!-- Desktop sidebar -->
    <aside class="admin-sidebar hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[248px] lg:shrink-0 lg:flex-col lg:border-r lg:px-3 lg:py-4">
      <NuxtLink to="/admin/today" class="flex items-center gap-2.5 px-2.5 pb-5">
        <BrandMark :size="32" />
        <span class="flex flex-col leading-tight">
          <span class="admin-ink text-[15px] font-semibold">MemberBook</span>
          <span class="admin-muted text-xs">Admin</span>
        </span>
      </NuxtLink>

      <nav class="flex-1 space-y-5 overflow-y-auto" aria-label="Admin">
        <div v-for="group in ADMIN_NAV" :key="group.label">
          <p class="admin-nav-group px-2.5 pb-1.5">{{ group.label }}</p>
          <div class="space-y-0.5">
            <NuxtLink
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              class="admin-nav-link flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium"
              active-class="admin-nav-link--active"
            >
              <svg class="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
                <path :d="item.icon" />
              </svg>
              <span class="flex-1">{{ item.label }}</span>
              <span
                v-if="badgeFor(item)"
                class="admin-badge"
                :class="{ 'admin-badge--urgent': item.badge === 'inbox' }"
                :aria-label="`${badgeFor(item)} waiting`"
              >{{ badgeFor(item) }}</span>
            </NuxtLink>
          </div>
        </div>
      </nav>

      <div class="admin-sidebar-foot mt-3 space-y-0.5 border-t pt-3">
        <button
          type="button"
          class="admin-nav-link flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-sm"
          @click="toggle"
        >
          <svg class="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="night ? ADMIN_ICONS.sun : ADMIN_ICONS.moon" />
          </svg>
          {{ night ? "Light look" : "Dark look" }}
        </button>
        <button
          type="button"
          class="admin-nav-link flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-sm"
          @click="logout"
        >
          <svg class="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="ADMIN_ICONS.logout" />
          </svg>
          Log out
        </button>
      </div>
    </aside>

    <div class="min-w-0 flex-1">
      <!-- Top bar: search, new business -->
      <header class="admin-topbar sticky top-0 z-30 border-b" style="padding-top: env(safe-area-inset-top);">
        <div class="mx-auto flex h-14 max-w-[1240px] items-center gap-3 px-4 sm:px-8">
          <NuxtLink to="/admin/today" class="flex shrink-0 items-center gap-2 lg:hidden" aria-label="Admin home">
            <BrandMark :size="28" />
          </NuxtLink>
          <p class="admin-ink min-w-0 flex-1 truncate text-[15px] font-semibold lg:hidden">{{ currentLabel }}</p>

          <div class="hidden w-full max-w-md lg:block">
            <AdminSearch />
          </div>
          <div class="hidden flex-1 lg:block" />

          <button
            type="button"
            class="admin-icon-btn flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg lg:hidden"
            aria-label="Search"
            @click="searchOpen = true"
          >
            <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path :d="ADMIN_ICONS.search" /></svg>
          </button>
          <NuxtLink
            to="/admin/setup"
            class="admin-primary-btn inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path :d="ADMIN_ICONS.plus" /></svg>
            <span class="hidden sm:inline">New business</span>
            <span class="sr-only sm:hidden">New business</span>
          </NuxtLink>
        </div>
      </header>

      <main class="px-4 pb-28 pt-5 sm:px-8 sm:pt-7 lg:pb-12">
        <div class="mx-auto max-w-[1240px]">
          <slot />
        </div>
      </main>
    </div>

    <!-- Phone search -->
    <div v-if="searchOpen" class="admin-overlay fixed inset-0 z-50 lg:hidden" @click.self="searchOpen = false">
      <div class="admin-sheet mx-3 rounded-2xl p-3" style="margin-top: max(0.75rem, env(safe-area-inset-top));">
        <div class="flex items-center gap-2">
          <div class="flex-1">
            <AdminSearch autofocus :show-hint="false" @done="searchOpen = false" />
          </div>
          <button type="button" class="admin-muted cursor-pointer px-2 text-sm font-medium" @click="searchOpen = false">Close</button>
        </div>
      </div>
    </div>

    <!-- Phone bottom tabs -->
    <nav class="admin-tabbar fixed inset-x-0 bottom-0 z-40 lg:hidden" aria-label="Admin tabs">
      <div class="mx-auto grid max-w-lg grid-cols-5">
        <NuxtLink
          v-for="tab in tabs"
          :key="tab.to"
          :to="tab.to"
          class="admin-tab relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium"
          active-class="admin-tab--active"
        >
          <svg class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="tab.icon" />
          </svg>
          {{ tab.short ?? tab.label }}
          <span v-if="badgeFor(tab)" class="admin-badge absolute left-1/2 top-1.5 ml-2" :class="{ 'admin-badge--urgent': tab.badge === 'inbox' }">{{ badgeFor(tab) }}</span>
        </NuxtLink>
        <button
          type="button"
          class="admin-tab relative flex cursor-pointer flex-col items-center gap-1 py-2.5 text-[11px] font-medium"
          :class="{ 'admin-tab--active': moreOpen || moreActive }"
          :aria-expanded="moreOpen"
          @click="moreOpen = !moreOpen"
        >
          <svg class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="ADMIN_ICONS.menu" />
          </svg>
          More
          <span v-if="moreWaiting" class="admin-badge absolute left-1/2 top-1.5 ml-2">{{ moreWaiting }}</span>
        </button>
      </div>
    </nav>

    <!-- Phone "More" sheet -->
    <div v-if="moreOpen" class="admin-overlay fixed inset-0 z-30 lg:hidden" @click="moreOpen = false" />
    <div
      v-if="moreOpen"
      class="admin-sheet fixed inset-x-3 z-40 rounded-2xl p-2 lg:hidden"
      style="bottom: calc(4.5rem + env(safe-area-inset-bottom));"
    >
      <NuxtLink
        v-for="item in moreItems"
        :key="item.to"
        :to="item.to"
        class="admin-nav-link flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-medium"
        active-class="admin-nav-link--active"
        @click="moreOpen = false"
      >
        <svg class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path :d="item.icon" />
        </svg>
        <span class="flex-1">{{ item.label }}</span>
        <span v-if="badgeFor(item)" class="admin-badge">{{ badgeFor(item) }}</span>
        <span v-else class="admin-muted text-xs">{{ item.hint }}</span>
      </NuxtLink>
      <div class="admin-sidebar-foot mt-1 grid grid-cols-2 gap-1 border-t pt-1">
        <button
          type="button"
          class="admin-nav-link flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px]"
          @click="toggle"
        >
          <svg class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="night ? ADMIN_ICONS.sun : ADMIN_ICONS.moon" />
          </svg>
          {{ night ? "Light look" : "Dark look" }}
        </button>
        <button
          type="button"
          class="admin-nav-link flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px]"
          @click="logout"
        >
          <svg class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="ADMIN_ICONS.logout" />
          </svg>
          Log out
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { AdminBadgeKey, AdminNavItem } from "~/utils/admin-nav";

useSeoMeta({
  robots: "noindex, nofollow",
});

const { night, toggle } = useAdminTheme();

// Admin can be added to the phone's home screen as "MB Inbox" (opens the inbox,
// gets alerts through public/admin-sw.js).
useHead(() => ({
  htmlAttrs: { class: night.value ? "admin-root admin-root--night" : "admin-root" },
  meta: [
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "MB Inbox" },
    { name: "apple-mobile-web-app-status-bar-style", content: night.value ? "black" : "default" },
    { name: "theme-color", content: night.value ? "#0B0F14" : "#FFFFFF", key: "theme-color" },
  ],
  link: [
    { rel: "manifest", href: "/admin.webmanifest", key: "manifest" },
    // Inter is served from our own domain (app/assets/css/fonts.css), no Google Fonts round trip.
  ],
}));

const tabs = ADMIN_TAB_PATHS.map(p => ADMIN_NAV_ITEMS.find(i => i.to === p)).filter((i): i is AdminNavItem => !!i);
const moreItems = ADMIN_NAV_ITEMS.filter(i => !ADMIN_TAB_PATHS.includes(i.to));

const route = useRoute();
const moreOpen = ref(false);
const searchOpen = ref(false);
const moreActive = computed(() => moreItems.some(i => route.path.startsWith(i.to)));
const currentLabel = computed(() => adminNavItemFor(route.path)?.label ?? "Admin");

// Waiting counts for every queue, refreshed every minute and after each page change.
const badges = ref<Partial<Record<AdminBadgeKey, number>>>({});
async function loadBadges() {
  try {
    badges.value = await $fetch<Record<AdminBadgeKey, number>>("/api/admin/badges");
  }
  catch {
    // Badges are a nicety; never break the page.
  }
}
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  loadBadges();
  timer = setInterval(loadBadges, 60000);
});
onBeforeUnmount(() => clearInterval(timer));
watch(() => route.path, () => {
  moreOpen.value = false;
  searchOpen.value = false;
  loadBadges();
});

function countFor(item: AdminNavItem) {
  return item.badge ? badges.value[item.badge] ?? 0 : 0;
}
function shortCount(n: number) {
  if (!n) return "";
  return n > 99 ? "99+" : String(n);
}
function badgeFor(item: AdminNavItem) {
  return shortCount(countFor(item));
}
const moreWaiting = computed(() => shortCount(moreItems.reduce((t, i) => t + countFor(i), 0)));

// When the admin sign-in was last confirmed (middleware/admin.ts); cleared on logout.
const adminSessionOkAt = useState<number>("admin-session-ok-at", () => 0);
async function logout() {
  await $fetch("/api/admin/logout", { method: "POST" });
  adminSessionOkAt.value = 0;
  await navigateTo("/admin");
}
</script>
