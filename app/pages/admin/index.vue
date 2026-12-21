<template>
  <div class="admin-shell admin-glow flex min-h-screen items-center px-4 py-10" :class="{ 'admin-night': night }">
    <div class="mx-auto w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <div class="mb-6 flex items-center gap-2.5">
        <BrandMark :size="34" />
        <div>
          <h1 class="text-lg font-semibold text-slate-900">MemberBook admin</h1>
          <p class="text-xs text-slate-600">Admin login</p>
        </div>
      </div>

      <div
        v-if="error"
        class="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
      >
        {{ error }}
      </div>

      <form class="space-y-4" @submit.prevent="login">
        <AppInput
          v-model="password"
          label="Admin password"
          type="password"
          placeholder="Enter admin password"
          required
        />
        <AppButton type="submit" class="w-full" :loading="loading">
          Login
        </AppButton>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: false });

useSeoMeta({
  robots: "noindex, nofollow",
});
const { night } = useAdminTheme();
useHead(() => ({
  htmlAttrs: { class: night.value ? "admin-root admin-root--night" : "admin-root" },
  meta: [{ name: "theme-color", content: night.value ? "#0B0F14" : "#FFFFFF", key: "theme-color" }],
}));

const route = useRoute();
const password = ref("");
const error = ref("");
const loading = ref(false);

const { data: session } = await useFetch<{ authenticated: boolean }>("/api/admin/session", {
  key: "admin-login-session",
});

if (session.value?.authenticated) {
  await navigateTo("/admin/today");
}

async function login() {
  error.value = "";
  loading.value = true;
  try {
    await $fetch("/api/admin/login", {
      method: "POST",
      body: { password: password.value },
    });

    const redirect = typeof route.query.redirect === "string" ? route.query.redirect : "/admin/today";
    await navigateTo(redirect.startsWith("/admin/") ? redirect : "/admin/today");
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    error.value = err.data?.statusMessage || "Admin login failed";
  } finally {
    loading.value = false;
  }
}
</script>
