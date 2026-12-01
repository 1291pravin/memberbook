<template>
  <div class="min-h-screen bg-slate-50 px-4 py-6 sm:py-10">
    <div class="mx-auto w-full max-w-md">
      <div v-if="error" class="rounded-3xl border border-slate-200 bg-white p-6 text-center">
        <h1 class="text-lg font-semibold text-slate-800">This joining form link doesn't work</h1>
        <p class="mt-2 text-sm text-slate-600">Please ask at the desk for the new link or a paper form.</p>
      </div>

      <div v-else-if="data" class="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <div class="bg-primary-600 px-5 py-5 text-white">
          <p class="text-sm opacity-90">{{ formTitle(s) }}</p>
          <h1 class="text-2xl font-bold leading-tight">{{ data.name }}</h1>
        </div>

        <!-- Sent -->
        <div v-if="sent" class="space-y-3 p-6 text-center">
          <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-100 text-success-700">
            <svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
          </div>
          <p class="text-xl font-bold text-slate-800">Thank you, {{ firstName }}!</p>
          <p class="text-slate-600">
            {{ data.name }} has your form. They'll confirm your membership{{ chosenPlan ? ` (${chosenPlan.name})` : '' }} when you pay at the desk.
          </p>
          <p v-if="s.hindi" class="text-slate-600">धन्यवाद! आपका फॉर्म {{ data.name }} को मिल गया है।</p>
        </div>

        <form v-else class="space-y-6 p-5" novalidate @submit.prevent="submit">
          <input v-model="hp" type="text" name="website" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true">

          <!-- Personal -->
          <section class="space-y-4">
            <h2 class="text-sm font-bold uppercase tracking-wide text-primary-700">{{ L('personal') }}</h2>
            <div v-if="s.photo" class="flex items-center gap-3">
              <img v-if="photoUrl" :src="photoUrl" alt="Your photo" class="h-16 w-16 rounded-full object-cover">
              <span v-else class="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-500" aria-hidden="true">
                <svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 8a2 2 0 012-2h2l1.5-2h7L17 6h2a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" /><circle cx="12" cy="13" r="3.5" /></svg>
              </span>
              <label class="cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                {{ photoUrl ? 'Change photo' : 'Add your photo' }} <span class="font-normal text-slate-600">(optional)</span>
                <input type="file" accept="image/*" capture="user" class="sr-only" @change="onPhoto">
              </label>
            </div>
            <label class="block">
              <span :class="labelClass">{{ L('name') }} *</span>
              <input v-model.trim="f.name" type="text" autocomplete="name" maxlength="80" required :class="inputClass">
            </label>
            <label class="block">
              <span :class="labelClass">{{ L('mobile') }} *</span>
              <input v-model.trim="f.phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="98765 43210" required :class="inputClass">
            </label>
            <div v-if="show('dob') || show('gender')" class="grid grid-cols-2 gap-3">
              <label v-if="show('dob')" class="block">
                <span :class="labelClass">{{ L('dob') }}</span>
                <input v-model="f.birthDate" type="date" :max="data.today" :class="inputClass">
              </label>
              <div v-if="show('gender')">
                <span :class="labelClass">{{ L('gender') }}</span>
                <div class="mt-1 flex flex-wrap gap-1.5">
                  <button v-for="g in genders" :key="g.value" type="button" :aria-pressed="f.gender === g.value" :class="chip(f.gender === g.value)" @click="f.gender = f.gender === g.value ? '' : g.value">{{ s.hindi ? FORM_LABELS[g.value].hi : FORM_LABELS[g.value].en }}</button>
                </div>
              </div>
            </div>
            <label v-if="show('email')" class="block">
              <span :class="labelClass">{{ L('email') }}</span>
              <input v-model.trim="f.email" type="email" autocomplete="email" maxlength="120" :class="inputClass">
            </label>
            <label v-if="show('address')" class="block">
              <span :class="labelClass">{{ L('address') }}</span>
              <input v-model.trim="f.address" type="text" autocomplete="street-address" maxlength="200" :class="inputClass">
            </label>
          </section>

          <!-- Membership -->
          <section class="space-y-4">
            <h2 class="text-sm font-bold uppercase tracking-wide text-primary-700">{{ L('membership') }}</h2>
            <div v-if="data.plans.length">
              <span :class="labelClass">{{ L('plan') }}</span>
              <div class="mt-1 space-y-2">
                <label
                  v-for="p in data.plans"
                  :key="p.id"
                  class="flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-4 py-3"
                  :class="f.planId === p.id ? 'border-primary-600 bg-primary-50' : 'border-slate-200'"
                >
                  <span class="flex items-center gap-3">
                    <input v-model="f.planId" type="radio" name="plan" :value="p.id" class="h-4 w-4 accent-primary-600">
                    <span>
                      <span class="block font-semibold text-slate-800">{{ p.name }}</span>
                      <span class="block text-sm text-slate-600">{{ durationText(p) }}</span>
                    </span>
                  </span>
                  <span class="font-bold text-slate-800">{{ formFeeLabel(p.price / 100) }}</span>
                </label>
              </div>
              <p v-if="admission" class="mt-2 text-sm text-slate-600">{{ L('admissionFee') }}: {{ admission }}</p>
            </div>
            <label class="block">
              <span :class="labelClass">{{ L('startDate') }}</span>
              <input v-model="f.startDate" type="date" :class="inputClass">
            </label>
            <div v-if="s.goals">
              <span :class="labelClass">{{ L('goal') }}</span>
              <div class="mt-1 flex flex-wrap gap-1.5">
                <button v-for="g in FITNESS_GOALS" :key="g.key" type="button" :aria-pressed="f.goal === g.key" :class="chip(f.goal === g.key)" @click="f.goal = f.goal === g.key ? '' : g.key">{{ B(g) }}</button>
              </div>
            </div>
          </section>

          <!-- Health -->
          <section v-if="s.health" class="space-y-3">
            <h2 class="text-sm font-bold uppercase tracking-wide text-primary-700">{{ L('health') }}</h2>
            <p class="text-sm text-slate-700">{{ L('healthAsk') }}</p>
            <div class="grid grid-cols-1 gap-2">
              <label v-for="c in HEALTH_CONDITIONS" :key="c.key" class="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 has-[:checked]:border-amber-500 has-[:checked]:bg-amber-50">
                <input v-model="f.health" type="checkbox" :value="c.key" class="h-4 w-4 accent-amber-600">
                {{ B(c) }}
              </label>
            </div>
            <label class="block">
              <span :class="labelClass">{{ L('healthOther') }}</span>
              <input v-model.trim="f.healthNote" type="text" maxlength="300" :class="inputClass">
            </label>
            <label class="flex items-start gap-3 text-sm text-slate-800">
              <input v-model="f.fitDeclared" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-primary-600">
              <span>{{ L('healthDeclare') }} *</span>
            </label>
          </section>

          <!-- Emergency -->
          <section v-if="s.emergency" class="space-y-3">
            <h2 class="text-sm font-bold uppercase tracking-wide text-primary-700">{{ L('emergency') }}</h2>
            <div class="grid grid-cols-2 gap-3">
              <label class="block">
                <span :class="labelClass">{{ L('emergencyName') }}</span>
                <input v-model.trim="f.emergencyName" type="text" maxlength="80" :class="inputClass">
              </label>
              <label class="block">
                <span :class="labelClass">{{ L('relation') }}</span>
                <input v-model.trim="f.emergencyRelation" type="text" maxlength="40" placeholder="Father, wife…" :class="inputClass">
              </label>
            </div>
            <label class="block">
              <span :class="labelClass">{{ L('phone') }}</span>
              <input v-model.trim="f.emergencyPhone" type="tel" inputmode="tel" maxlength="16" :class="inputClass">
            </label>
          </section>

          <!-- The owner's own questions -->
          <section v-if="s.questions.length" class="space-y-4">
            <h2 class="text-sm font-bold uppercase tracking-wide text-primary-700">{{ L('moreDetails') }}</h2>
            <div v-for="(q, i) in s.questions" :key="i">
              <label v-if="q.type === 'text'" class="block">
                <span :class="labelClass">{{ q.label }}</span>
                <input v-model.trim="answers[i]" type="text" maxlength="200" :class="inputClass">
              </label>
              <template v-else>
                <span :class="labelClass">{{ q.label }}</span>
                <div class="mt-1 flex flex-wrap gap-1.5">
                  <button
                    v-for="o in (q.type === 'yesno' ? ['Yes', 'No'] : choiceOptions(q.options))"
                    :key="o"
                    type="button"
                    :aria-pressed="answers[i] === o"
                    :class="chip(answers[i] === o)"
                    @click="answers[i] = answers[i] === o ? '' : o"
                  >
                    {{ q.type === 'yesno' ? L(o === 'Yes' ? 'yes' : 'no') : o }}
                  </button>
                </div>
              </template>
            </div>
          </section>

          <!-- Rules -->
          <section class="space-y-3">
            <h2 class="text-sm font-bold uppercase tracking-wide text-primary-700">{{ L('rules') }}</h2>
            <ol v-if="rules.length" class="list-decimal space-y-1 rounded-xl bg-slate-50 py-3 pl-8 pr-3 text-sm text-slate-700">
              <li v-for="(r, i) in rules" :key="i">{{ r }}</li>
            </ol>
            <label class="flex items-start gap-3 text-sm text-slate-800">
              <input v-model="f.rulesAccepted" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-primary-600">
              <span>{{ L('agreeRules') }} *</span>
            </label>
            <label class="flex items-start gap-3 text-sm text-slate-800">
              <input v-model="f.whatsappConsent" type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-primary-600">
              <span>{{ L('consentWhatsapp') }} <span class="text-slate-600">So you hear before your fee is due.</span></span>
            </label>
          </section>

          <p v-if="message" class="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{{ message }}</p>
          <button type="submit" class="w-full rounded-2xl bg-primary-600 px-4 py-3.5 text-base font-bold text-white hover:bg-primary-700 disabled:opacity-60" :disabled="busy">
            {{ busy ? 'Sending…' : 'Send my form' }}
          </button>
          <p class="text-center text-xs text-slate-600">Your details go only to {{ data.name }}.</p>
        </form>
      </div>

      <p class="mt-5 text-center text-xs text-slate-600">
        Form by <a href="https://memberbook.in/tools/gym-membership-form?utm_source=join_form&utm_medium=referral&utm_campaign=membership_form" class="font-semibold text-primary-700 hover:underline">MemberBook</a>. Make a free joining form for your gym.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FormLabelKey, OnlineFormSettings, OptionalField } from "~~/shared/utils/membership-form";
import { FITNESS_GOALS, FORM_LABELS, HEALTH_CONDITIONS, bilingual, choiceOptions, formLabel, formFeeLabel, formTitle, ruleLines } from "~~/shared/utils/membership-form";

definePageMeta({ layout: false });

interface JoinPlan { id: number; name: string; price: number; durationType: string; durationValue: number }
interface JoinData { name: string; type: string; settings: OnlineFormSettings; plans: JoinPlan[]; today: string }

const token = String(useRoute().params.token);
const { data, error } = await useFetch<JoinData>(`/api/join/${token}`);

useHead(() => ({
  title: data.value ? `Join ${data.value.name}` : "Joining form",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
}));

const s = computed<OnlineFormSettings>(() => data.value?.settings ?? { title: "", hidden: [], questions: [], hindi: false, health: true, emergency: true, goals: true, photo: true, admissionFee: "", rules: "" });
const show = (field: OptionalField) => !s.value.hidden.includes(field);
const answers = reactive<string[]>([]);
const L = (k: FormLabelKey) => formLabel(k, s.value.hindi);
const B = (i: { en: string; hi: string }) => bilingual(i, s.value.hindi);
const rules = computed(() => ruleLines(s.value.rules));
const admission = computed(() => formFeeLabel(s.value.admissionFee));
const genders = [{ value: "male" as const }, { value: "female" as const }, { value: "other" as const }];

const labelClass = "text-sm font-semibold text-slate-700";
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-800 placeholder-slate-500 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20";
const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-primary-600 bg-primary-600 text-white" : "border-slate-300 bg-white text-slate-700"}`;

const f = reactive({
  name: "",
  phone: "",
  birthDate: "",
  gender: "" as "" | "male" | "female" | "other",
  email: "",
  address: "",
  planId: null as number | null,
  startDate: data.value?.today ?? "",
  goal: "",
  health: [] as string[],
  healthNote: "",
  fitDeclared: false,
  emergencyName: "",
  emergencyRelation: "",
  emergencyPhone: "",
  rulesAccepted: false,
  whatsappConsent: false,
});
const hp = ref("");

const chosenPlan = computed(() => data.value?.plans.find(p => p.id === f.planId) ?? null);
const firstName = computed(() => f.name.split(" ")[0] || "");

function durationText(p: JoinPlan) {
  const n = p.durationValue;
  const unit = { daily: "day", weekly: "week", monthly: "month", yearly: "year" }[p.durationType] ?? p.durationType;
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

const photo = ref<Blob | null>(null);
const thumb = ref<Blob | null>(null);
const photoUrl = ref("");
async function resize(file: File, max: number, quality: number) {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * k);
  c.height = Math.round(bitmap.height * k);
  c.getContext("2d")?.drawImage(bitmap, 0, 0, c.width, c.height);
  return await new Promise<Blob | null>(r => c.toBlob(r, "image/webp", quality));
}
async function onPhoto(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file || !file.type.startsWith("image/")) return;
  try {
    photo.value = await resize(file, 800, 0.85);
    thumb.value = await resize(file, 192, 0.8);
    if (photoUrl.value) URL.revokeObjectURL(photoUrl.value);
    photoUrl.value = photo.value ? URL.createObjectURL(photo.value) : "";
  }
  catch {
    message.value = "Couldn't read that photo. You can send the form without it.";
  }
}

const busy = ref(false);
const message = ref("");
const sent = ref(false);

async function submit() {
  message.value = "";
  if (f.name.length < 2) return (message.value = "Please write your full name.");
  if (f.phone.replace(/\D/g, "").length < 10) return (message.value = "Please give your 10-digit mobile number.");
  if (s.value.health && !f.fitDeclared) return (message.value = "Please tick the health declaration.");
  if (!f.rulesAccepted) return (message.value = "Please agree to the rules to send the form.");

  const body = new FormData();
  for (const [k, v] of Object.entries(f)) {
    if (k === "health") body.append(k, (v as string[]).join(","));
    else if (typeof v === "boolean") body.append(k, v ? "1" : "0");
    else if (v !== null && v !== "") body.append(k, String(v));
  }
  body.append("website", hp.value);
  answers.forEach((a, i) => {
    if (a) body.append(`q${i}`, a);
  });
  if (photo.value) body.append("photo", photo.value, "photo.webp");
  if (thumb.value) body.append("thumb", thumb.value, "thumb.webp");

  busy.value = true;
  try {
    await $fetch(`/api/join/${token}`, { method: "POST", body });
    sent.value = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    message.value = err.data?.statusMessage || "Couldn't send the form. Please check your internet and try again.";
  }
  finally {
    busy.value = false;
  }
}
</script>
