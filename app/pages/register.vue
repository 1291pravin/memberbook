<template>
  <div class="flex min-h-[80vh] items-center justify-center px-4 py-10">
    <div class="w-full max-w-md">
      <SignupSteps :current="1" />
      <div class="rounded-[32px] border border-slate-200 bg-white p-6 sm:p-8">
        <div class="mb-6 text-center">
          <h1 class="text-3xl font-extrabold tracking-tight text-slate-800">Start free. <span class="serif-accent text-primary-600">We do the setup.</span></h1>
          <p class="mt-2 text-slate-600">Create your account, tell us about your business and send your list. That's it.</p>
          <p v-if="pickedPlan" class="mt-3 rounded-2xl bg-primary-50 px-4 py-3 text-sm text-slate-700">
            You picked <strong>{{ pickedPlan.name }}</strong>. Sign up and add your business first. Then start your {{ PLAN_TRIAL_DAYS }}-day free trial in one tap.
          </p>
        </div>

      <div
        v-if="error"
        class="mb-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700"
      >
        {{ error }}
      </div>

      <form class="space-y-4" @submit.prevent="handleRegister">
        <input v-model="form.websiteHp" type="text" name="website_hp" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true">
        <AppInput
          v-model="form.name"
          label="Name"
          placeholder="Your name"
          required
        />
        <AppInput
          v-model="form.email"
          label="Email"
          type="email"
          placeholder="you@example.com"
          required
        />
        <AppInput
          v-model="form.password"
          label="Password"
          type="password"
          placeholder="At least 6 characters"
          required
        />
        <AppButton type="submit" size="lg" class="w-full" :loading="loading">
          Continue
        </AppButton>
      </form>

      <div class="relative my-6">
        <div class="absolute inset-0 flex items-center">
          <div class="w-full border-t border-slate-200" />
        </div>
        <div class="relative flex justify-center text-sm">
          <span class="bg-white px-2 text-slate-600">or</span>
        </div>
      </div>

      <a
        href="/auth/google"
        class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        @click="rememberRedirect(); trackFunnelStep('registration_submit', { method: 'google' })"
      >
        <svg class="w-5 h-5" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        Continue with Google
      </a>

      <p class="mt-6 text-center text-sm text-slate-600">
        Already have an account?
        <NuxtLink
          :to="route.query.redirect ? `/login?redirect=${encodeURIComponent(route.query.redirect as string)}` : '/login'"
          class="text-primary-600 hover:text-primary-500 font-medium"
          >Sign in</NuxtLink
        >
      </p>

      <ul class="mt-6 space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-600">
        <li class="flex gap-2"><span aria-hidden="true" class="text-primary-600">&#10003;</span> Free forever. No card, no limit on members.</li>
        <li class="flex gap-2"><span aria-hidden="true" class="text-primary-600">&#10003;</span> Look around and send yourself a sample reminder before adding anyone real.</li>
        <li class="flex gap-2"><span aria-hidden="true" class="text-primary-600">&#10003;</span> Only you and your staff see your members. Export or delete any time. <NuxtLink to="/privacy" class="font-medium text-primary-700 underline underline-offset-2">Privacy</NuxtLink></li>
      </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "default", middleware: "guest" });

// Prevent indexing of register page
useSeoMeta({
  title: "Sign up free - MemberBook",
  description: "Create your free MemberBook account. Send us your register and we set up members, plans and WhatsApp fee reminders for you.",
  robots: "noindex, nofollow",
});

const { fetch: refreshSession } = useUserSession();

const form = reactive({ name: "", email: "", password: "", websiteHp: "" });
const error = ref("");
const loading = ref(false);
const { trackFunnelStep } = useAnalytics();

const route = useRoute();

// "Start 14 days free" on the pricing cards links here with ?plan=autopilot|pro.
// Remember the choice through sign-up and onboarding, so the dashboard can offer the trial.
const planIntent = useCookie<string | null>("mb_plan_intent", { maxAge: 60 * 60 * 24 * 14, sameSite: "lax" });
const pickedPlan = computed(() => {
  const key = route.query.plan;
  return key === "autopilot" || key === "pro" ? getPlanDef(key) : null;
});
if (pickedPlan.value) planIntent.value = pickedPlan.value.key;

onMounted(() => {
  trackFunnelStep("register_page_view", {
    redirect: typeof route.query.redirect === "string" ? route.query.redirect : undefined,
  });
});

// Google sign-in leaves the site, so keep the page to return to (such as an
// invite link) in a short cookie, as the login page does.
const afterLogin = useCookie<string | null>("mb_after_login", { maxAge: 600, sameSite: "lax", path: "/" });
function rememberRedirect() {
  const redirect = route.query.redirect as string;
  if (redirect && redirect.startsWith("/") && !redirect.startsWith("//")) afterLogin.value = redirect;
}

async function handleRegister() {
  error.value = "";
  loading.value = true;
  try {
    trackFunnelStep("registration_submit", { method: "email" });
    await $fetch("/api/auth/register", {
      method: "POST",
      body: { name: form.name, email: form.email, password: form.password, website_hp: form.websiteHp },
    });
    trackFunnelStep("registration_success", { method: "email" });
    await refreshSession();

    // Handle redirect parameter
    const redirect = route.query.redirect as string;
    if (redirect && redirect.startsWith("/")) {
      navigateTo(redirect);
    } else {
      navigateTo("/onboarding");
    }
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    error.value = err.data?.statusMessage || "Registration failed";
  } finally {
    loading.value = false;
  }
}
</script>
