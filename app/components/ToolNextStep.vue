<template>
  <div class="rounded-2xl border border-primary-200 bg-primary-50 p-4 text-left" role="status">
    <p class="font-semibold text-slate-800">{{ title }}</p>
    <p class="mt-1 text-sm leading-relaxed text-slate-700">{{ body }}</p>
    <NuxtLink
      to="/register"
      class="mt-3 inline-flex items-center rounded-full bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
      @click="go"
    >
      {{ label }}
    </NuxtLink>
    <p class="mt-2 text-xs text-slate-600">Free. No card needed.</p>
  </div>
</template>

<script setup lang="ts">
// Shown right after a visitor gets something out of a free tool (a receipt, a result):
// the moment they most need the next step. Keeps what they typed for onboarding.
const props = defineProps<{
  title: string
  body: string
  label: string
  cta: string
  type?: "gym" | "library" | "tuition" | "other"
  name?: string
}>();

const route = useRoute();
const { trackCtaClick } = useAnalytics();

function go() {
  saveSignupPrefill({ type: props.type, name: props.name, from: route.path });
  trackCtaClick(props.cta, { page: route.path });
}
</script>
