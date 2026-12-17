<template>
  <div class="mx-auto max-w-3xl space-y-5 p-4 lg:p-6">
    <div>
      <NuxtLink to="/dashboard/members" class="text-sm font-medium text-primary-700 hover:underline">← {{ t.members }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-800">Joining form</h1>
      <p class="mt-1 text-sm text-slate-600">
        New {{ t.membersLower }} fill your membership form on their phone. Each form waits here. Check it, then add them with their plan, and their fee due date and reminders are set up.
      </p>
    </div>

    <!-- Carry over the form made on the free tool -->
    <div v-if="draft && isOwner" class="rounded-2xl border-2 border-primary-600 bg-primary-50 p-4">
      <p class="font-semibold text-slate-800">Use the form you made{{ draft.settings.businessName ? ` for ${draft.settings.businessName}` : '' }}?</p>
      <p class="mt-1 text-sm text-slate-700">
        We'll copy your sections, rules{{ draft.settings.hindi ? ', Hindi labels' : '' }}<template v-if="draftPlans.length && !data?.plans.length"> and add your {{ draftPlans.length }} plans ({{ draftPlans.map(p => p.name).join(', ') }})</template>.
      </p>
      <div class="mt-3 flex flex-wrap gap-2">
        <AppButton size="sm" :loading="applying" @click="applyDraft">Use it</AppButton>
        <AppAction tone="slate" @click="forgetDraft">No thanks</AppAction>
      </div>
    </div>

    <!-- Just signed up (came for a membership form): the one thing to do first -->
    <div v-if="isNew && data && !data.pending.length && !data.done.length" class="rounded-2xl border-2 border-primary-600 bg-white p-4" data-testid="joining-form-start">
      <p class="text-[15px] font-extrabold text-primary-700">Your online form is ready</p>
      <h2 class="mt-1 text-xl font-extrabold tracking-tight text-slate-800">Send this link to your {{ t.membersLower }}</h2>
      <p class="mt-1.5 text-[15px] leading-relaxed text-slate-700">
        They fill in their name, WhatsApp number and plan on their phone. You tap Add, and their fee reminders are set up. You don't type anything.
      </p>
      <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <a :href="shareLink" target="_blank" rel="noopener" class="flex min-h-12 items-center justify-center rounded-xl bg-[#1f8f4e] px-4 py-3 text-base font-bold text-white" @click="trackFunnelStep('joining_form_first_share', { via: 'whatsapp' })">Send on WhatsApp</a>
        <button type="button" class="min-h-12 rounded-xl border-2 border-slate-300 px-4 py-3 text-base font-bold text-slate-800" @click="copy(); trackFunnelStep('joining_form_first_share', { via: 'copy' })">{{ copied ? 'Copied' : 'Copy link' }}</button>
      </div>
      <p v-if="!data.plans.length" class="mt-3 text-sm text-slate-700">
        Tip: <NuxtLink to="/dashboard/plans" class="font-semibold text-primary-700 underline underline-offset-2">add your fees</NuxtLink> so the form asks which plan they want.
      </p>
      <p class="mt-3 text-sm text-slate-700">
        Have a register already?
        <NuxtLink to="/dashboard/quick-add" class="font-semibold text-primary-700 underline underline-offset-2">Add {{ t.membersLower }} yourself</NuxtLink>
        or <NuxtLink to="/dashboard/upload" class="font-semibold text-primary-700 underline underline-offset-2">send a photo of it</NuxtLink>.
      </p>
    </div>

    <template v-if="data">
      <!-- Waiting forms -->
      <AppCard :title="data.pending.length ? `Waiting for you: ${data.pending.length}` : 'Filled forms'">
        <p v-if="!data.pending.length" class="text-sm text-slate-600">
          No new forms. Share your link or put the QR poster at the desk, and forms show up here. We also email you when one comes in.
        </p>
        <ul v-else class="divide-y divide-slate-100">
          <li v-for="r in data.pending" :key="r.id" class="py-3">
            <div class="flex items-start gap-3">
              <img v-if="r.hasPhoto" :src="`/api/orgs/${orgId}/join-form/requests/${r.id}/photo?size=thumb`" alt="" class="h-11 w-11 shrink-0 rounded-full object-cover">
              <span v-else class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700">{{ r.name.charAt(0).toUpperCase() }}</span>
              <div class="min-w-0 flex-1">
                <p class="font-semibold text-slate-800">{{ r.name }}</p>
                <p class="text-sm text-slate-600">{{ formatPhone(r.phone) }} · {{ planName(r.planId) || 'No plan picked' }} · {{ ago(r.createdAt) }}</p>
                <p v-if="healthList(r).length" class="mt-1 inline-block rounded-lg bg-amber-50 px-2 py-0.5 text-sm font-medium text-amber-800">Health: {{ healthList(r).join(', ') }}</p>
                <p v-if="!r.whatsappConsent" class="mt-1 text-sm text-slate-600">Didn't agree to WhatsApp reminders, so none will be sent.</p>
                <details class="mt-1 text-sm">
                  <summary class="cursor-pointer font-medium text-primary-700">All details</summary>
                  <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-slate-700">
                    <template v-for="row in detailRows(r)" :key="row[0]">
                      <dt class="text-slate-600">{{ row[0] }}</dt>
                      <dd class="text-slate-800">{{ row[1] }}</dd>
                    </template>
                  </dl>
                </details>
                <div class="mt-2 flex flex-wrap gap-1">
                  <AppAction icon="plus" @click="openAdd(r)">Add as {{ t.memberLower }}</AppAction>
                  <AppAction icon="whatsapp" tone="whatsapp" :href="waLink(r)" external>WhatsApp</AppAction>
                  <AppAction tone="danger" :loading="declining === r.id" @click="decline(r)">Decline</AppAction>
                </div>
              </div>
            </div>
          </li>
        </ul>
        <div v-if="data?.done.length" class="mt-4 border-t border-slate-100 pt-3">
          <p class="text-sm font-semibold text-slate-700">Recently handled</p>
          <ul class="mt-1 space-y-1 text-sm text-slate-600">
            <li v-for="r in data?.done ?? []" :key="r.id">
              <NuxtLink v-if="r.memberId" :to="`/dashboard/members/${r.memberId}`" class="font-medium text-primary-700 hover:underline">{{ r.name }}</NuxtLink>
              <span v-else>{{ r.name }}</span>
              · {{ r.status === 'added' ? 'added' : 'declined' }} · {{ ago(r.createdAt) }}
            </li>
          </ul>
        </div>
      </AppCard>

      <!-- Share -->
      <AppCard title="Share your form">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div class="mx-auto w-40 shrink-0 sm:mx-0" v-html="qr" />
          <div class="min-w-0 flex-1 space-y-2">
            <p class="break-all rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{{ data.url }}</p>
            <div class="flex flex-wrap gap-1">
              <AppAction :icon="copied ? 'check' : 'copy'" @click="copy">{{ copied ? 'Copied' : 'Copy link' }}</AppAction>
              <AppAction icon="whatsapp" tone="whatsapp" :href="shareLink" external>Send on WhatsApp</AppAction>
              <AppAction icon="download" @click="printPoster">Print QR poster</AppAction>
              <AppAction icon="eye" tone="slate" :href="data.url" external>See the form</AppAction>
            </div>
            <p class="text-sm text-slate-600">
              Need paper forms too?
              <NuxtLink to="/tools/gym-membership-form" class="font-medium text-primary-700 hover:underline" @click="seedTool">Download a printable PDF</NuxtLink>
            </p>
          </div>
        </div>
        <p v-if="!data.plans.length" class="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          You have no plans yet, so the form can't ask which plan they want.
          <NuxtLink to="/dashboard/plans" class="font-semibold underline">Add your plans</NuxtLink>
        </p>
      </AppCard>

      <!-- Settings -->
      <AppCard v-if="isOwner" title="What the form asks">
        <div class="space-y-4">
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label v-for="o in toggles" :key="o.key" class="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50">
              <input v-model="edit[o.key]" type="checkbox" class="h-4 w-4 accent-primary-600">
              {{ o.label }}
            </label>
          </div>
          <FormCustomFields v-model:title="edit.title" v-model:hidden="edit.hidden" v-model:questions="edit.questions" :hindi="edit.hindi" />
          <label class="block">
            <span class="text-sm font-semibold text-slate-700">Admission fee shown on the form (₹, optional)</span>
            <input v-model="edit.admissionFee" type="text" inputmode="numeric" maxlength="6" class="mt-1 w-40 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800" @input="edit.admissionFee = edit.admissionFee.replace(/[^\d]/g, '')">
          </label>
          <label class="block">
            <span class="text-sm font-semibold text-slate-700">Rules (one per line)</span>
            <textarea v-model="edit.rules" rows="6" maxlength="1500" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-800" />
          </label>
          <div class="flex items-center gap-3">
            <AppButton :loading="saving" @click="saveSettings">Save</AppButton>
            <span v-if="saved" class="text-sm font-medium text-success-700">Saved</span>
          </div>
          <p class="border-t border-slate-100 pt-3 text-sm text-slate-600">
            Link shared by mistake?
            <button type="button" class="font-medium text-danger-700 hover:underline" @click="resetLink">Make a new link</button>
            (the old link and poster stop working).
          </p>
        </div>
      </AppCard>
    </template>

    <!-- Printable poster (only shows when printing) -->
    <div v-if="data" class="jf-poster hidden print:block">
      <p class="jf-poster-biz">{{ currentOrg?.name }}</p>
      <h2 class="jf-poster-title">New here? Scan to join</h2>
      <p class="jf-poster-sub">Fill your membership form on your phone</p>
      <div class="jf-poster-qr" v-html="qr" />
      <p class="jf-poster-url">{{ data.url }}</p>
    </div>

    <!-- Add as member -->
    <AppModal :open="!!adding" :title="adding ? `Add ${adding.name}` : ''" @close="adding = null">
      <form v-if="adding" class="space-y-4" @submit.prevent="confirmAdd">
        <AppSelect v-model="addForm.planId" label="Plan" :options="planOptions" placeholder="No plan for now" />
        <AppInput v-if="addForm.planId" v-model="addForm.startDate" type="date" label="Start date" required />
        <template v-if="addForm.planId">
          <AppInput v-model="addForm.paid" type="text" inputmode="numeric" label="Fee paid now (₹, optional)" placeholder="Leave empty if not paid yet" />
          <AppSelect v-if="addForm.paid" v-model="addForm.method" label="Paid by" :options="[{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'card', label: 'Card' }, { value: 'bank_transfer', label: 'Bank transfer' }]" />
        </template>
        <p v-if="addError" class="rounded-xl bg-red-50 p-3 text-sm text-red-700">{{ addError }}</p>
        <AppButton type="submit" class="w-full" :loading="addBusy">Add {{ t.memberLower }}</AppButton>
      </form>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { renderSVG } from "uqr";
import type { MembershipFormSettings, OnlineFormSettings } from "~~/shared/utils/membership-form";
import { FITNESS_GOALS, FORM_DRAFT_STORAGE_KEY, HEALTH_CONDITIONS, cleanOnlineSettings } from "~~/shared/utils/membership-form";
import { formatPhone } from "~~/shared/utils/phone";

definePageMeta({ layout: "dashboard", middleware: "org-required" });
useHead({ title: "Joining form - MemberBook" });

interface JoinPlan { id: number; name: string; price: number; durationType: string; durationValue: number }
interface JoinRequest {
  id: number; name: string; phone: string; email: string | null; gender: string | null; birthDate: string | null; address: string | null;
  planId: number | null; startDate: string | null; goal: string | null; health: string | null; healthNote: string | null;
  emergencyName: string | null; emergencyRelation: string | null; emergencyPhone: string | null;
  whatsappConsent: boolean; rulesAcceptedAt: string | null; answers: string | null; hasPhoto: boolean; status: string; memberId: number | null; createdAt: string;
}
interface JoinFormData { url: string; settings: OnlineFormSettings; plans: JoinPlan[]; pending: JoinRequest[]; done: JoinRequest[]; today: string }

const { orgId, currentOrg } = useOrg();
const t = useTerminology();
const route = useRoute();
const isNew = computed(() => route.query.new === "1");
const { trackFunnelStep } = useAnalytics();
const isOwner = computed(() => currentOrg.value?.role === "owner");
const { data, refresh } = await useFetch<JoinFormData>(() => `/api/orgs/${orgId.value}/join-form`, { key: `join-form-${orgId.value}` });

const qr = computed(() => data.value?.url
  ? renderSVG(data.value.url, { border: 1 }).replace("<svg ", "<svg width=\"100%\" role=\"img\" aria-label=\"Joining form QR code\" ")
  : "");
const shareLink = computed(() => `https://wa.me/?text=${encodeURIComponent(`Join ${currentOrg.value?.name ?? "us"}: please fill your membership form here ${data.value?.url ?? ""}`)}`);

// ── Settings ──
const toggles: { key: "photo" | "goals" | "health" | "emergency" | "hindi"; label: string }[] = [
  { key: "photo", label: "Ask for a photo" },
  { key: "goals", label: "Fitness goal" },
  { key: "health", label: "Health declaration" },
  { key: "emergency", label: "Emergency contact" },
  { key: "hindi", label: "Hindi labels too" },
];
const edit = reactive<OnlineFormSettings>(cleanOnlineSettings(null));
watch(() => data.value?.settings, (v) => {
  if (v) Object.assign(edit, JSON.parse(JSON.stringify(v)));
}, { immediate: true });
const saving = ref(false);
const saved = ref(false);
async function saveSettings() {
  saving.value = true;
  saved.value = false;
  try {
    await $fetch(`/api/orgs/${orgId.value}/join-form`, { method: "PUT", body: edit });
    saved.value = true;
    await refresh();
  }
  finally {
    saving.value = false;
  }
}

async function resetLink() {
  if (!window.confirm("Make a new link? The old link and QR poster will stop working.")) return;
  await $fetch(`/api/orgs/${orgId.value}/join-form/reset`, { method: "POST" });
  await refresh();
}

// ── The form made on the free tool, carried over after signup ──
const draft = ref<{ settings: MembershipFormSettings; wantsOnline?: boolean } | null>(null);
onMounted(() => {
  try {
    const d = JSON.parse(localStorage.getItem(FORM_DRAFT_STORAGE_KEY) || "null");
    if (d?.wantsOnline && d.settings) draft.value = d;
  }
  catch {
    // nothing saved
  }
});
const draftPlans = computed(() => (draft.value?.settings.plans ?? []).filter(p => p.name.trim() && Number(p.fee) > 0));
const applying = ref(false);
async function applyDraft() {
  if (!draft.value) return;
  applying.value = true;
  try {
    const d = draft.value.settings;
    await $fetch(`/api/orgs/${orgId.value}/join-form`, { method: "PUT", body: { ...d } });
    if (!data.value?.plans.length) {
      for (const p of draftPlans.value) {
        await $fetch(`/api/orgs/${orgId.value}/plans`, {
          method: "POST",
          body: p.months % 12 === 0
            ? { name: p.name.trim(), price: Math.round(Number(p.fee) * 100), durationType: "yearly", durationValue: p.months / 12 }
            : { name: p.name.trim(), price: Math.round(Number(p.fee) * 100), durationType: "monthly", durationValue: p.months },
        });
      }
    }
    forgetDraft();
    await refresh();
  }
  finally {
    applying.value = false;
  }
}
function forgetDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(FORM_DRAFT_STORAGE_KEY) || "null");
    if (d) localStorage.setItem(FORM_DRAFT_STORAGE_KEY, JSON.stringify({ ...d, wantsOnline: false }));
  }
  catch {
    // ignore
  }
  draft.value = null;
}

/** Fill the free tool with this business's name and plans before opening it. */
function seedTool() {
  try {
    const prev = JSON.parse(localStorage.getItem(FORM_DRAFT_STORAGE_KEY) || "null");
    const settings = {
      ...(prev?.settings ?? {}),
      businessName: currentOrg.value?.name ?? "",
      hindi: edit.hindi,
      health: edit.health,
      emergency: edit.emergency,
      goals: edit.goals,
      photo: true,
      rules: edit.rules,
      admissionFee: edit.admissionFee,
      title: edit.title,
      hidden: [...edit.hidden],
      questions: edit.questions.map(q => ({ ...q })),
      plans: (data.value?.plans ?? []).slice(0, 6).map(p => ({ name: p.name, fee: String(Math.round(p.price / 100)), months: p.durationType === "yearly" ? p.durationValue * 12 : p.durationType === "monthly" ? p.durationValue : 1 })),
    };
    localStorage.setItem(FORM_DRAFT_STORAGE_KEY, JSON.stringify({ settings, wantsOnline: false, savedAt: new Date().toISOString() }));
  }
  catch {
    // the tool still opens with its sample form
  }
}

// ── Requests ──
function parseAnswers(json: string | null): { q: string; a: string }[] {
  try {
    return json ? JSON.parse(json) : [];
  }
  catch {
    return [];
  }
}
const waLink = (r: JoinRequest) => `https://wa.me/91${r.phone}`;
const planName = (id: number | null) => data.value?.plans.find(p => p.id === id)?.name ?? "";
const healthList = (r: JoinRequest) => (r.health || "").split(",").filter(Boolean).map(k => HEALTH_CONDITIONS.find(c => c.key === k)?.en ?? k);
function ago(iso: string) {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
function detailRows(r: JoinRequest): [string, string][] {
  const rows: [string, string | null | undefined][] = [
    ["Email", r.email],
    ["Born", r.birthDate],
    ["Gender", r.gender],
    ["Address", r.address],
    ["Start", r.startDate],
    ["Goal", FITNESS_GOALS.find(g => g.key === r.goal)?.en],
    ["Health", r.health === null ? null : healthList(r).length ? healthList(r).join(", ") : "Nothing ticked"],
    ["Health note", r.healthNote],
    ["Emergency", [r.emergencyName, r.emergencyRelation ? `(${r.emergencyRelation})` : "", r.emergencyPhone ? formatPhone(r.emergencyPhone) : ""].filter(Boolean).join(" ")],
    ["Rules", r.rulesAcceptedAt ? "Agreed" : null],
    ["WhatsApp", r.whatsappConsent ? "OK to send reminders" : "Not agreed"],
    ...parseAnswers(r.answers).map(a => [a.q, a.a] as [string, string]),
  ];
  return rows.filter((x): x is [string, string] => !!x[1]);
}

const planOptions = computed(() => (data.value?.plans ?? []).map(p => ({ value: p.id, label: `${p.name} (₹${(p.price / 100).toLocaleString("en-IN")})` })));
const adding = ref<JoinRequest | null>(null);
const addForm = reactive({ planId: "" as number | "", startDate: "", paid: "", method: "cash" });
const addBusy = ref(false);
const addError = ref("");
function openAdd(r: JoinRequest) {
  adding.value = r;
  addError.value = "";
  addForm.planId = r.planId && data.value?.plans.some(p => p.id === r.planId) ? r.planId : "";
  addForm.startDate = r.startDate || data.value?.today || "";
  addForm.paid = "";
  addForm.method = "cash";
}
async function confirmAdd() {
  if (!adding.value) return;
  addBusy.value = true;
  addError.value = "";
  try {
    const paid = Number(String(addForm.paid).replace(/[^\d.]/g, ""));
    const res = await $fetch<{ memberId: number }>(`/api/orgs/${orgId.value}/join-form/requests/${adding.value.id}/add`, {
      method: "POST",
      body: {
        planId: addForm.planId || null,
        startDate: addForm.startDate,
        payment: addForm.planId && paid > 0 ? { amount: Math.round(paid * 100), method: addForm.method, date: data.value?.today } : null,
      },
    });
    adding.value = null;
    await refresh();
    await navigateTo(`/dashboard/members/${res.memberId}`);
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    addError.value = err.data?.statusMessage || "Couldn't add them. Please try again.";
  }
  finally {
    addBusy.value = false;
  }
}

const declining = ref<number | null>(null);
async function decline(r: JoinRequest) {
  if (!window.confirm(`Decline ${r.name}'s form? It will be removed from this list.`)) return;
  declining.value = r.id;
  try {
    await $fetch(`/api/orgs/${orgId.value}/join-form/requests/${r.id}/decline`, { method: "POST" });
    await refresh();
  }
  finally {
    declining.value = null;
  }
}

const copied = ref(false);
async function copy() {
  try {
    await navigator.clipboard.writeText(data.value?.url || "");
    copied.value = true;
  }
  catch {
    // clipboard blocked
  }
}
function printPoster() {
  window.print();
}
</script>

<style>
@media print {
  @page { size: A4; margin: 0; }
  body * { visibility: hidden; }
  .jf-poster, .jf-poster * { visibility: visible; }
  .jf-poster { position: fixed; inset: 0; display: flex !important; flex-direction: column; align-items: center; justify-content: center; text-align: center; background: #fff; padding: 40px; }
  .jf-poster-biz { font-size: 20px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #0F766E; }
  .jf-poster-title { margin-top: 12px; font-size: 44px; font-weight: 800; color: #0f172a; }
  .jf-poster-sub { margin-top: 6px; font-size: 20px; color: #334155; }
  .jf-poster-qr { margin-top: 28px; width: 360px; }
  .jf-poster-url { margin-top: 16px; font-size: 13px; color: #475569; }
}
</style>
