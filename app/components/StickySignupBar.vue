<template>
  <div v-if="applies" aria-hidden="true" class="h-20" />
  <Transition name="mb-sticky">
    <div
      v-if="applies && visible"
      class="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-6px_20px_rgba(15,23,42,0.08)] backdrop-blur"
      role="region"
      aria-label="Start using MemberBook"
    >
      <div class="mx-auto flex max-w-3xl items-center gap-3">
        <p class="min-w-0 flex-1 text-sm leading-snug text-slate-700">{{ copy }}</p>
        <NuxtLink
          to="/register"
          class="shrink-0 rounded-full bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
          @click="go"
        >
          Start free
        </NuxtLink>
        <button type="button" class="shrink-0 p-1 text-slate-600 hover:text-slate-800" aria-label="Close" @click="dismiss">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
// Phone readers of guides, blog posts and free tools scroll long pages and leave
// from the middle; this keeps one sign-up button in reach once they are reading.
const route = useRoute();
const { loggedIn } = useUserSession();
const { trackCtaClick } = useAnalytics();

const DISMISS_KEY = "mb_sticky_signup_closed";
const visible = ref(false);
const closed = ref(false);

const applies = computed(() =>
  !loggedIn.value && !closed.value && /^\/(guides|blog|tools)\/[^/]+/.test(route.path),
);

const type = computed(() => businessTypeForPath(route.path));
const copy = computed(() => ({
  gym: "See who hasn't paid. Free member list with WhatsApp reminders.",
  library: "Seats, due dates and fee reminders for your library. Free.",
  tuition: "All your students' fees in one list, with reminders. Free.",
  other: "",
}[type.value ?? "other"] || "Free member list with WhatsApp fee reminders and UPI pay links."));

function onScroll() {
  visible.value = window.scrollY > 700;
}

function go() {
  saveSignupPrefill({ type: type.value, from: route.path });
  trackCtaClick("sticky_start_free", { page: route.path });
}

function dismiss() {
  closed.value = true;
  try { sessionStorage.setItem(DISMISS_KEY, "1"); }
  catch { /* ignore */ }
}

onMounted(() => {
  try { closed.value = sessionStorage.getItem(DISMISS_KEY) === "1"; }
  catch { /* ignore */ }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
});
onBeforeUnmount(() => window.removeEventListener("scroll", onScroll));
</script>

<style scoped>
.mb-sticky-enter-active, .mb-sticky-leave-active { transition: transform 0.2s ease, opacity 0.2s ease; }
.mb-sticky-enter-from, .mb-sticky-leave-to { transform: translateY(100%); opacity: 0; }
</style>
