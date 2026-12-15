<template>
  <div class="max-w-lg p-4">
    <!-- Saved: say what happens next, and make "add another" one tap -->
    <div v-if="saved" class="space-y-5 py-4" data-testid="member-added">
      <div class="rounded-[24px] bg-primary-50 p-5">
        <p class="text-sm font-bold text-primary-800">✓ Saved</p>
        <h1 class="mt-1 text-2xl font-extrabold tracking-tight text-slate-800">{{ saved.name }} is added</h1>
        <p class="mt-1 text-slate-700">{{ saved.feeLine }}</p>
      </div>
      <AppButton size="lg" class="w-full" @click="resetForm">+ Add another {{ t.memberLower }}</AppButton>
      <div class="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold">
        <NuxtLink :to="`/dashboard/members/${saved.id}`" class="text-primary-700 hover:underline">Open {{ firstName(saved.name) }}'s page</NuxtLink>
        <NuxtLink to="/dashboard/members" class="text-primary-700 hover:underline">All {{ t.membersLower }}</NuxtLink>
      </div>
    </div>

    <template v-else>
      <h1 class="mb-5 text-xl font-bold text-slate-800">Add {{ t.memberLower }}</h1>

      <div v-if="error" class="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{{ error }}</div>

      <form class="space-y-5" @submit.prevent="handleSubmit">
        <AppInput v-model="form.name" label="Name" :placeholder="`${t.member}'s name`" required />
        <div>
          <AppInput
            v-model="form.phone"
            label="WhatsApp number"
            type="tel"
            placeholder="98765 43210"
            :error="phoneError"
          />
          <p v-if="samePhone" class="mt-1 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
            {{ samePhone.name }} already has this number.
            <NuxtLink :to="`/dashboard/members/${samePhone.id}`" class="font-semibold underline">Open {{ firstName(samePhone.name) }}</NuxtLink>
          </p>
          <p v-else-if="!phoneError" class="mt-1 text-xs text-slate-600">Fee reminders go to this number.</p>
        </div>

        <!-- Fee -->
        <fieldset class="space-y-3 rounded-[24px] border border-slate-200 bg-white p-4">
          <legend class="px-1 text-sm font-bold text-slate-800">Fee</legend>
          <AppSelect
            v-model="form.planChoice"
            label="Fee plan"
            :options="planChoices"
          />
          <div v-if="form.planChoice === NEW_FEE" class="grid grid-cols-2 gap-2">
            <AppInput v-model="form.newPrice" label="Fee (₹)" type="number" placeholder="800" required />
            <AppSelect v-model="form.newMonths" label="Paid every" :options="monthOptions" />
          </div>

          <template v-if="form.planChoice !== NO_FEE">
            <p class="pt-1 text-sm font-medium text-slate-700">When is the fee due?</p>
            <div class="space-y-2" role="radiogroup" aria-label="When is the fee due?">
              <label
                v-for="o in whenOptions"
                :key="o.value"
                class="flex cursor-pointer items-start gap-3 rounded-2xl border p-3"
                :class="form.when === o.value ? 'border-primary-500 bg-primary-50' : 'border-slate-200'"
              >
                <input v-model="form.when" type="radio" name="when" :value="o.value" class="mt-0.5 h-4 w-4 text-primary-600 focus:ring-primary-500">
                <span class="text-sm font-semibold text-slate-800">{{ o.label }}</span>
              </label>
            </div>

            <div v-if="form.when === 'paid'" class="space-y-2">
              <p class="text-sm font-medium text-slate-700">Paid by</p>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="m in paymentMethods"
                  :key="m.value"
                  type="button"
                  class="rounded-full px-4 py-2 text-sm font-semibold"
                  :class="form.paymentMethod === m.value ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'"
                  :aria-pressed="form.paymentMethod === m.value"
                  @click="form.paymentMethod = m.value"
                >{{ m.label }}</button>
              </div>
            </div>
            <AppInput v-if="form.when === 'existing'" v-model="form.dueDate" label="Next fee due on" type="date" required />

            <p v-if="feeLine" class="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{{ feeLine }}</p>
          </template>
          <p v-else class="text-sm text-slate-600">Without a fee, MemberBook can't tell you when {{ form.name.trim() ? firstName(form.name) : `this ${t.memberLower}` }} has to pay. You can set it later.</p>
        </fieldset>

        <!-- More details (optional) -->
        <div>
          <button
            type="button"
            class="flex items-center gap-1 text-sm font-semibold text-primary-700"
            :aria-expanded="showMoreDetails"
            @click="showMoreDetails = !showMoreDetails"
          >
            <svg class="h-4 w-4 transition-transform" :class="{ 'rotate-90': showMoreDetails }" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
            More details (optional)
          </button>
          <div v-if="showMoreDetails" class="mt-3 space-y-4">
            <AppInput v-model="form.email" label="Email" type="email" placeholder="name@example.com" />
            <AppSelect
              v-model="form.gender"
              label="Gender"
              :options="[
                { value: '', label: 'Prefer not to say' },
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]"
            />
            <AppInput v-model="form.fatherName" label="Father's name" />
            <AppInput v-model="form.birthDate" label="Birthday" type="date" />
            <AppInput v-model="form.address" label="Address" />
            <AppInput v-model="form.batch" label="Batch or timing" placeholder="e.g. Morning, 6 PM batch" />
            <div>
              <label for="member-notes" class="mb-1 block text-sm font-medium text-slate-700">Notes</label>
              <textarea
                id="member-notes"
                v-model="form.notes"
                rows="3"
                class="block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-800 placeholder-slate-500 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 sm:text-sm"
              />
            </div>
          </div>
        </div>

        <AppButton type="submit" size="lg" class="w-full" :loading="saving">Save {{ t.memberLower }}</AppButton>
        <p class="text-center text-sm text-slate-600">
          Many to add?
          <NuxtLink to="/dashboard/quick-add" class="font-semibold text-primary-700 hover:underline">Add several at once</NuxtLink>
          or
          <NuxtLink to="/dashboard/upload" class="font-semibold text-primary-700 hover:underline">send us your list</NuxtLink>.
        </p>
      </form>
    </template>
  </div>
</template>

<script setup lang="ts">
import { validatePhone, normalizePhone } from "~~/shared/utils/phone";
import { QUICK_PLAN_MONTHS, quickPlanName } from "~~/shared/utils/onboarding-goal";

definePageMeta({ layout: "dashboard", middleware: "org-required" });

const { orgId, currentOrg } = useOrg();
const { formatCurrency } = useFormatCurrency();
const t = useTerminology();
const receiptNudge = useReceiptNudge();
const isOwner = computed(() => currentOrg.value?.role === "owner");

const NEW_FEE = "__new";
const NO_FEE = "__none";

interface Plan {
  id: number;
  name: string;
  price: number;
  durationType: string;
  durationValue: number;
  active: boolean;
}

const { data: plansData, refresh: refreshPlans } = await useFetch<{ plans: Plan[] }>(`/api/orgs/${orgId.value}/plans`);
const plans = computed(() => (plansData.value?.plans ?? []).filter(p => p.active));

const planChoices = computed(() => [
  ...plans.value.map(p => ({ value: String(p.id), label: `${p.name} · ${formatCurrency(p.price)}` })),
  ...(isOwner.value || plans.value.length === 0 ? [{ value: NEW_FEE, label: "+ New fee" }] : []),
  { value: NO_FEE, label: "No fee for now" },
]);
const monthOptions = QUICK_PLAN_MONTHS.map(m => ({ value: m, label: m === 1 ? "Month" : m === 12 ? "Year" : `${m} months` }));
const whenOptions = computed(() => [
  { value: "paid", label: "Joining today, paid now" },
  { value: "later", label: "Joining today, will pay later" },
  { value: "existing", label: `Already a ${t.value.memberLower}` },
]);
const paymentMethods = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank" },
];

function defaultPlanChoice() {
  return plans.value[0] ? String(plans.value[0].id) : NEW_FEE;
}

const form = reactive({
  name: "",
  phone: "",
  planChoice: defaultPlanChoice(),
  newPrice: "",
  newMonths: 1 as number,
  when: "paid" as "paid" | "later" | "existing",
  paymentMethod: "cash",
  dueDate: "",
  email: "",
  gender: "",
  fatherName: "",
  birthDate: "",
  address: "",
  batch: "",
  notes: "",
});
const showMoreDetails = ref(false);
const error = ref("");
const phoneError = ref("");
const saving = ref(false);
const saved = ref<{ id: number; name: string; feeLine: string } | null>(null);

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

/** The fee picked on the form: an existing plan or the typed one. */
const fee = computed<{ price: number; months: number } | null>(() => {
  if (form.planChoice === NO_FEE) return null;
  if (form.planChoice === NEW_FEE) {
    const rupees = Number(String(form.newPrice).replace(/[,₹\s]/g, ""));
    return rupees > 0 ? { price: Math.round(rupees * 100), months: Number(form.newMonths) } : null;
  }
  const p = plans.value.find(x => String(x.id) === form.planChoice);
  if (!p) return null;
  const months = p.durationType === "yearly" ? p.durationValue * 12 : p.durationType === "monthly" ? p.durationValue : 0;
  return { price: p.price, months };
});

/** Next due date for a plan started today (months only; daily/weekly plans show no date). */
function nextDueFromToday(months: number) {
  if (!months) return null;
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return toLocalDateString(d);
}

/** One plain sentence saying what will happen, shown before saving and after. */
const feeLine = computed(() => {
  const f = fee.value;
  if (!f) return "";
  const amount = formatCurrency(f.price);
  const today = todayLocal();
  if (form.when === "paid") {
    const next = nextDueFromToday(f.months);
    return `${amount} paid today${next ? `. Next fee due on ${shortDate(next, today)}.` : "."}`;
  }
  if (form.when === "later") return `${amount} due today. It shows in Fees due so you can remind them.`;
  if (!form.dueDate) return "";
  if (form.dueDate > today) return `Paid till ${shortDate(addDaysToDateString(form.dueDate, -1), today)}. Next fee of ${amount} due on ${shortDate(form.dueDate, today)}.`;
  return `${amount} due since ${shortDate(form.dueDate, today)}. It shows in Fees due so you can remind them.`;
});

function resetForm() {
  Object.assign(form, {
    name: "", phone: "", planChoice: defaultPlanChoice(), newPrice: "", newMonths: 1, when: form.when, paymentMethod: "cash", dueDate: "",
    email: "", gender: "", fatherName: "", birthDate: "", address: "", batch: "", notes: "",
  });
  showMoreDetails.value = false;
  samePhone.value = null;
  saved.value = null;
  error.value = "";
  phoneError.value = "";
}

function validatePhoneField() {
  phoneError.value = form.phone.trim() ? validatePhone(form.phone) || "" : "";
  checkSamePhone();
}

/** Warn before adding the same person twice (same 10-digit number), as soon as 10 digits are typed. */
const samePhone = ref<{ id: number; name: string } | null>(null);
watch(() => form.phone, () => {
  phoneError.value = "";
  checkSamePhone();
});
async function checkSamePhone() {
  samePhone.value = null;
  const digits = form.phone.replace(/\D/g, "").slice(-10);
  if (digits.length !== 10 || phoneError.value) return;
  try {
    const res = await $fetch<{ members: { id: number; name: string; phone: string | null }[] }>(`/api/orgs/${orgId.value}/members`, { query: { search: digits } });
    const hit = res.members.find(m => (m.phone ?? "").replace(/\D/g, "").endsWith(digits));
    if (hit && digits === form.phone.replace(/\D/g, "").slice(-10)) samePhone.value = { id: hit.id, name: hit.name };
  }
  catch {
    // only a hint
  }
}

/** A typed fee reuses a matching plan, or becomes a new one ("Monthly", "3 months", ...). */
async function planIdForNewFee(f: { price: number; months: number }): Promise<number> {
  const same = plans.value.find(p => p.price === f.price && ((p.durationType === "monthly" && p.durationValue === f.months) || (f.months === 12 && p.durationType === "yearly" && p.durationValue === 1)));
  if (same) return same.id;
  const base = quickPlanName(f.months);
  const taken = new Set(plans.value.map(p => p.name.toLowerCase().trim()));
  const name = taken.has(base.toLowerCase()) ? `${base} ₹${(f.price / 100).toLocaleString("en-IN")}` : base;
  const { plan } = await $fetch<{ plan: Plan }>(`/api/orgs/${orgId.value}/plans`, {
    method: "POST",
    body: { name, price: f.price, durationType: "monthly", durationValue: f.months },
  });
  await refreshPlans();
  return plan.id;
}

async function handleSubmit() {
  error.value = "";
  validatePhoneField();
  if (phoneError.value) return;
  if (form.planChoice === NEW_FEE && !fee.value) {
    error.value = "Type the fee in rupees, or pick \"No fee for now\".";
    return;
  }
  if (form.planChoice !== NO_FEE && form.when === "existing" && !form.dueDate) {
    error.value = "Pick the date the next fee is due.";
    return;
  }

  saving.value = true;
  try {
    const body: Record<string, unknown> = {
      name: form.name,
      phone: form.phone ? normalizePhone(form.phone) : "",
      email: form.email,
      gender: form.gender || null,
      fatherName: form.fatherName || null,
      birthDate: form.birthDate || null,
      address: form.address || null,
      batch: form.batch || null,
      notes: form.notes,
    };
    const line = feeLine.value;
    if (fee.value) {
      body.planId = form.planChoice === NEW_FEE ? await planIdForNewFee(fee.value) : Number(form.planChoice);
      if (form.when === "existing") {
        body.dueDate = form.dueDate;
      }
      else {
        body.startDate = todayLocal();
        if (form.when === "paid") body.payment = { amount: fee.value.price, date: todayLocal(), method: form.paymentMethod };
      }
    }

    const data = await $fetch<{ member: { id: number }; paymentId?: number | null }>(`/api/orgs/${orgId.value}/members`, { method: "POST", body });
    receiptNudge.show(data.paymentId, form.name);
    saved.value = {
      id: data.member.id,
      name: form.name.trim(),
      feeLine: line || "No fee set yet. You can set it from their page.",
    };
    window.scrollTo({ top: 0 });
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    error.value = err.data?.statusMessage || `Couldn't add the ${t.value.memberLower}. Please try again.`;
  }
  finally {
    saving.value = false;
  }
}
</script>
