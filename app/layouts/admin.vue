<template>
  <div class="admin-shell min-h-screen lg:flex">
    <!-- Desktop sidebar -->
    <aside class="admin-sidebar hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:px-3.5 lg:py-5">
      <NuxtLink to="/admin/today" class="flex items-center gap-2.5 px-2.5 pb-6">
        <BrandMark :size="30" />
        <span class="flex flex-col leading-tight">
          <span class="text-sm font-semibold text-slate-900">MemberBook</span>
          <span class="admin-muted text-xs">Control room</span>
        </span>
      </NuxtLink>

      <nav class="flex-1 space-y-5 overflow-y-auto">
        <div v-for="group in groups" :key="group.label">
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
              <span v-if="badgeFor(item.to)" class="rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">{{ badgeFor(item.to) }}</span>
            </NuxtLink>
          </div>
        </div>
      </nav>

      <button
        type="button"
        class="admin-nav-link mt-3 flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-sm"
        @click="logout"
      >
        <svg class="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
        </svg>
        Log out
      </button>
    </aside>

    <!-- Phone top bar -->
    <header class="admin-sidebar sticky top-0 z-30 flex items-center gap-2.5 border-b px-4 py-2.5 lg:hidden" style="padding-top: max(0.625rem, env(safe-area-inset-top));">
      <NuxtLink to="/admin/today" class="flex items-center gap-2">
        <BrandMark :size="26" />
        <span class="text-sm font-semibold text-slate-900">MemberBook</span>
      </NuxtLink>
      <span class="admin-muted text-sm">· {{ currentLabel }}</span>
    </header>

    <main class="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-8 sm:pt-7 lg:pb-10">
      <div class="mx-auto max-w-[1240px]">
        <slot />
      </div>
    </main>

    <!-- Phone bottom tabs -->
    <nav class="admin-tabbar fixed inset-x-0 bottom-0 z-40 lg:hidden" aria-label="Admin">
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
          <span v-if="badgeFor(tab.to)" class="absolute left-1/2 top-1.5 ml-2 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">{{ badgeFor(tab.to) }}</span>
        </NuxtLink>
        <button
          type="button"
          class="admin-tab flex cursor-pointer flex-col items-center gap-1 py-2.5 text-[11px] font-medium"
          :class="{ 'admin-tab--active': moreOpen || moreActive }"
          @click="moreOpen = !moreOpen"
        >
          <svg class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          More
        </button>
      </div>
    </nav>

    <!-- Phone "More" sheet -->
    <div v-if="moreOpen" class="fixed inset-0 z-30 bg-black/60 lg:hidden" @click="moreOpen = false" />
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
        <span class="admin-muted text-xs">{{ item.hint }}</span>
      </NuxtLink>
      <button
        type="button"
        class="admin-nav-link flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px]"
        @click="logout"
      >
        <svg class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
        </svg>
        Log out
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
useSeoMeta({
  robots: "noindex, nofollow",
});

// Admin can be added to the phone's home screen as "MB Inbox" (opens the inbox,
// gets alerts through public/admin-sw.js).
useHead({
  htmlAttrs: { class: "admin-dark" },
  meta: [
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "MB Inbox" },
    { name: "apple-mobile-web-app-status-bar-style", content: "black" },
    { name: "theme-color", content: "#0B0F14", key: "theme-color" },
  ],
  link: [
    { rel: "manifest", href: "/admin.webmanifest", key: "manifest" },
    { rel: "preconnect", href: "https://fonts.googleapis.com" },
    { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "" },
    { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" },
  ],
});

const ICONS = {
  home: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5",
  inbox: "M4 4h16v12H8l-4 4z",
  businesses: "M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4",
  visitors: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  traffic: "M3 17l5-5 4 4 8-8M15 8h5v5",
  outreach: "M3 6h18v12H3zM3 6l9 7 9-7",
  usage: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  setup: "M14 3v5h5M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM9 14l2 2 4-4",
  addons: "M12 3v18M3 12h18M5 5h14v14H5z",
};

const groups = [
  {
    label: "Daily",
    items: [
      { to: "/admin/today", label: "Home", icon: ICONS.home },
      { to: "/admin/inbox", label: "Inbox", icon: ICONS.inbox },
    ],
  },
  {
    label: "Customers",
    items: [
      { to: "/admin/businesses", label: "Businesses", icon: ICONS.businesses },
      { to: "/admin/setup", label: "Set up", icon: ICONS.setup },
      { to: "/admin/services", label: "Plans & add-ons", icon: ICONS.addons },
    ],
  },
  {
    label: "Growth",
    items: [
      { to: "/admin/traffic", label: "Traffic", icon: ICONS.traffic },
      { to: "/admin/analytics", label: "Visitors", icon: ICONS.visitors },
      { to: "/admin/outreach", label: "Cold email", icon: ICONS.outreach },
      { to: "/admin/usage", label: "Usage", icon: ICONS.usage },
    ],
  },
];

const tabs: Array<{ to: string; label: string; short?: string; icon: string }> = [
  { to: "/admin/today", label: "Home", icon: ICONS.home },
  { to: "/admin/inbox", label: "Inbox", icon: ICONS.inbox },
  { to: "/admin/businesses", label: "Businesses", short: "Clients", icon: ICONS.businesses },
  { to: "/admin/traffic", label: "Traffic", icon: ICONS.traffic },
];

const moreItems = [
  { to: "/admin/analytics", label: "Visitors", hint: "Sources, funnel", icon: ICONS.visitors },
  { to: "/admin/setup", label: "Set up", hint: "Uploads to load", icon: ICONS.setup },
  { to: "/admin/services", label: "Plans & add-ons", hint: "Bills, websites", icon: ICONS.addons },
  { to: "/admin/outreach", label: "Cold email", hint: "Leads, sends", icon: ICONS.outreach },
  { to: "/admin/usage", label: "Usage", hint: "Product numbers", icon: ICONS.usage },
];

const route = useRoute();
const moreOpen = ref(false);
const moreActive = computed(() => moreItems.some(i => route.path.startsWith(i.to)));
const currentLabel = computed(() => {
  const all = groups.flatMap(g => g.items);
  return all.find(i => route.path.startsWith(i.to))?.label ?? "Admin";
});
watch(() => route.fullPath, () => { moreOpen.value = false; });

// Unread chats and emails, refreshed every minute while the page is open.
const badges = ref<{ inbox: number } | null>(null);
async function loadBadges() {
  try {
    badges.value = await $fetch<{ inbox: number }>("/api/admin/badges");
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
function badgeFor(to: string) {
  if (to === "/admin/inbox" && badges.value?.inbox) return badges.value.inbox > 99 ? "99+" : String(badges.value.inbox);
  return "";
}

async function logout() {
  await $fetch("/api/admin/logout", { method: "POST" });
  await navigateTo("/admin");
}
</script>
