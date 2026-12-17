<template>
  <div class="mx-auto max-w-xl px-4 pb-32 pt-4 lg:p-6">
    <SignupSteps v-if="isNew" :current="3" />

    <div v-if="pendingState" class="py-16 text-center text-slate-600">Loading…</div>

    <!-- First win: the reminder a member would get -->
    <section v-else-if="view === 'win' && preview" :data-testid="preview.isSample ? 'quick-add-sample' : 'quick-add-win'">
      <p class="text-[15px] font-extrabold text-primary-700">{{ winHeadline }}</p>
      <h1 class="mt-1 text-2xl font-extrabold tracking-tight text-slate-800 sm:text-3xl">This is what {{ firstWord(preview.memberName) }} gets on WhatsApp</h1>
      <p v-if="preview.isSample" class="mt-1.5 text-[15px] leading-relaxed text-slate-600">
        {{ state?.goalSentence ? `${state.goalSentence} ` : "" }}{{ firstWord(preview.memberName) }} is a made-up {{ people.replace(/s$/, "") }}. Each of your {{ people }} gets this on the day their fee is due, with a button that pays you by UPI.
      </p>
      <p v-else class="mt-1 text-slate-600">For the fee due {{ preview.payDate }}.</p>

      <div class="mt-5 rounded-[24px] bg-[#efeae2] p-3 pb-2">
        <div class="max-w-[330px] rounded-xl bg-white px-3 pb-1.5 pt-2.5 text-[15px] leading-relaxed text-slate-800 shadow-sm">
          <!-- eslint-disable-next-line vue/no-v-html -->
          <p class="whitespace-pre-line" v-html="waHtml(preview.text)" />
          <p class="mt-1 text-right text-xs text-slate-500">9:00 AM</p>
        </div>
        <a :href="preview.payUrl" target="_blank" rel="noopener" class="mt-1 block max-w-[330px] rounded-xl bg-white py-2.5 text-center text-[15px] font-semibold text-sky-700 shadow-sm">↗ Pay now</a>
      </div>
      <p class="mt-3 text-sm text-slate-600">
        <template v-if="preview.hasUpi">Pay now opens their UPI app and pays your UPI ID directly.</template>
        <template v-else-if="!isOwner">Ask the owner to add the UPI ID, so Pay now pays you directly.</template>
        <template v-else>Add your UPI ID so Pay now opens their UPI app and pays you directly:</template>
      </p>
      <UpiIdInline v-if="!preview.hasUpi && isOwner" class="mt-2" @saved="preview.hasUpi = true" />

      <div class="mt-6 space-y-3">
        <template v-if="canSend && isOwner">
          <div v-if="!state?.hasOwnerWhatsapp && !sampleSentTo">
            <AppInput id="owner-wa" v-model="ownerPhone" type="tel" label="Your WhatsApp number" placeholder="98765 43210" />
          </div>
          <p v-if="sampleSentTo" class="rounded-2xl bg-primary-50 p-4 text-[15px] font-semibold text-primary-800" role="status">
            Sent to {{ sampleSentTo }}. Open WhatsApp to see it.
          </p>
          <AppButton v-else size="lg" class="w-full" :loading="sending" @click="sendSample">Send this to my WhatsApp</AppButton>
          <p v-if="sampleError" class="text-sm text-danger-600">{{ sampleError }}</p>
        </template>
        <template v-if="preview.isSample">
          <AppButton :variant="canSend && isOwner && !sampleSentTo ? 'secondary' : 'primary'" size="lg" class="w-full" @click="backToForm">Add my {{ people }}</AppButton>
          <div class="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[15px] font-bold">
            <NuxtLink to="/dashboard/members?import=1" class="text-primary-700 underline underline-offset-4">Paste a list</NuxtLink>
            <NuxtLink to="/dashboard/upload" class="text-primary-700 underline underline-offset-4">Send register photo</NuxtLink>
            <NuxtLink v-if="state?.business.type === 'gym'" to="/dashboard/joining-form?new=1" class="text-primary-700 underline underline-offset-4">Members fill a form</NuxtLink>
          </div>
        </template>
        <template v-else>
          <AppButton variant="secondary" size="lg" class="w-full" @click="backToForm">Add the rest of my {{ t.membersLower }}</AppButton>
          <NuxtLink to="/dashboard/collections" class="block text-center text-[15px] font-bold text-primary-700 underline underline-offset-4">See who has to pay</NuxtLink>
        </template>
      </div>

      <p class="mt-6 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700">
        From <span class="font-semibold">Fees due</span> you can send this with one tap, free. Or let us send every reminder for you each morning on the Autopilot plan, free for {{ REMINDER_TRIAL_DAYS }} days.
      </p>
    </section>

    <!-- The form -->
    <section v-else>
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-800 sm:text-3xl">{{ heading }}</h1>
      <p class="mt-1.5 text-[15px] leading-relaxed text-slate-600">{{ subheading }}</p>

      <p v-if="savedNote" class="mt-4 rounded-2xl bg-primary-50 p-3 text-sm font-semibold text-primary-800" role="status">{{ savedNote }}</p>

      <form class="mt-4 space-y-3" novalidate @submit.prevent="save">
        <div v-for="(row, i) in visibleRows" :key="row.key" class="rounded-[20px] border border-slate-200 bg-white p-3.5" :data-testid="`quick-row-${i}`">
          <div class="mb-2 flex items-center justify-between text-[13px] font-bold uppercase tracking-wide text-slate-600">
            <span>{{ t.member }} {{ i + 1 }}</span>
            <span v-if="rowReady(row)" class="text-primary-700">✓ Ready</span>
          </div>

          <input
            v-if="!row.memberId"
            v-model="row.name"
            :aria-label="`${t.member} ${i + 1} name`"
            class="qa-in"
            placeholder="Name"
            autocomplete="off"
          >
          <p v-else class="px-1 text-[17px] font-bold text-slate-800">{{ row.name }}</p>

          <div class="mt-2 grid grid-cols-2 gap-2">
            <input
              v-if="!row.hadPhone"
              v-model="row.phone"
              :aria-label="`${t.member} ${i + 1} WhatsApp number`"
              class="qa-in"
              type="tel"
              inputmode="numeric"
              placeholder="WhatsApp no."
            >
            <p v-else class="qa-in flex items-center text-slate-600">{{ row.phone }}</p>

            <select
              v-if="!row.hadDue"
              v-model="row.plan"
              :aria-label="`${t.member} ${i + 1} plan`"
              class="qa-in !px-2.5 !text-[15px]"
              :class="row.plan ? 'text-slate-800' : 'text-slate-500'"
            >
              <option value="">Plan</option>
              <option v-for="p in planOptions(row)" :key="p.value" :value="p.value">{{ p.label }}</option>
              <option value="__new">+ New fee</option>
            </select>
            <p v-else class="qa-in flex items-center text-slate-600">Due date set</p>
          </div>

          <div v-if="row.plan === '__new'" class="mt-2 grid grid-cols-2 gap-2">
            <label class="qa-in flex items-center gap-1 focus-within:border-primary-600">
              <span class="text-slate-600">₹</span>
              <input v-model="row.newPrice" :aria-label="`${t.member} ${i + 1} fee in rupees`" class="w-full bg-transparent outline-none" inputmode="numeric" placeholder="Fee">
            </label>
            <select v-model.number="row.newMonths" :aria-label="`${t.member} ${i + 1} how often`" class="qa-in !px-2.5 !text-[15px]">
              <option v-for="m in QUICK_PLAN_MONTHS" :key="m" :value="m">{{ m === 1 ? "Every month" : m === 12 ? "Every year" : `Every ${m} months` }}</option>
            </select>
          </div>

          <label v-if="!row.hadDue" class="mt-2 block">
            <span class="mb-1 block px-1 text-[13px] font-semibold text-slate-700">Next fee due</span>
            <input v-model="row.dueDate" :aria-label="`${t.member} ${i + 1} next fee due`" class="qa-in w-full" type="date">
          </label>

          <p v-if="row.error" class="mt-2 text-sm font-semibold text-danger-600">{{ row.error }}</p>
        </div>

        <button v-if="mode === 'new' && rows.length < 10" type="button" class="w-full rounded-2xl border-2 border-dashed border-slate-300 py-3 text-[15px] font-bold text-slate-700" @click="addRow">
          + Add another
        </button>
        <button v-if="mode === 'fill' && rows.length > visibleRows.length" type="button" class="w-full rounded-2xl border-2 border-dashed border-slate-300 py-3 text-[15px] font-bold text-slate-700" @click="showAll = true">
          Show all {{ rows.length }}
        </button>

        <p v-if="formError" class="text-sm font-semibold text-danger-600" role="alert">{{ formError }}</p>

        <AppButton type="submit" size="lg" class="w-full" :loading="saving" :disabled="!anyFilled">
          {{ mode === 'new' ? 'Save and see the reminder' : 'Save' }}
        </AppButton>
      </form>

      <div class="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-2 px-1 text-[15px] font-bold">
        <NuxtLink to="/dashboard/members?import=1" class="text-primary-700 underline underline-offset-4">Paste a list</NuxtLink>
        <NuxtLink to="/dashboard/upload" class="text-primary-700 underline underline-offset-4">Send register photo</NuxtLink>
        <NuxtLink to="/dashboard" class="text-slate-600 underline underline-offset-4">Later</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { QUICK_PLAN_MONTHS, READY_TARGET, peopleWordFor } from "~~/shared/utils/onboarding-goal";
import { REMINDER_TRIAL_DAYS } from "~~/shared/utils/add-ons";

definePageMeta({ layout: "dashboard", middleware: "org-required" });
useSeoMeta({ title: "Add your members", robots: "noindex, nofollow" });

interface Plan { id: number; name: string; price: number; durationType: string; durationValue: number }
interface State {
  business: { name: string; type: string };
  goal: string | null;
  goalSentence: string;
  hasOwnerWhatsapp: boolean;
  hasUpi: boolean;
  plans: Plan[];
  pending: { id: number; name: string; phone: string | null; hasDueDate: boolean }[];
  counts: { total: number; ready: number; withPhone: number; withDueDate: number };
}
interface Preview { memberId: number; memberName: string; payDate: string; text: string; payUrl: string; hasUpi: boolean; isSample?: boolean }
interface Row {
  key: number;
  memberId: number | null;
  name: string;
  phone: string;
  hadPhone: boolean;
  hadDue: boolean;
  plan: string; // "" | "<planId>" | "__new" | "new:<paise>:<months>"
  newPrice: string;
  newMonths: number;
  dueDate: string;
  error: string;
}

const route = useRoute();
const { orgId, currentOrg } = useOrg();
const t = useTerminology();
const { trackFunnelStep } = useAnalytics();
const isNew = computed(() => route.query.new === "1");
const isOwner = computed(() => currentOrg.value?.role === "owner");

const state = ref<State | null>(null);
const pendingState = ref(true);
const rows = ref<Row[]>([]);
const showAll = ref(false);
const view = ref<"form" | "win">("form");
const preview = ref<Preview | null>(null);
const canSend = ref(false);
const saving = ref(false);
const formError = ref("");
const savedNote = ref("");
const savedCount = ref(0);
const ownerPhone = ref("");
const sending = ref(false);
const sampleSentTo = ref("");
const sampleError = ref("");
let nextKey = 1;

const mode = computed(() => (state.value?.pending.length ? "fill" : "new"));
const visibleRows = computed(() => (showAll.value ? rows.value : rows.value.slice(0, 10)));
const people = computed(() => peopleWordFor(state.value?.business.type));

const heading = computed(() => {
  if (mode.value === "fill") {
    const n = state.value!.pending.length;
    return `Add phones and due dates for ${n === 60 ? "your" : n} ${people.value}`;
  }
  return (state.value?.counts.ready ?? 0) > 0
    ? `Add more ${people.value}`
    : `Add ${READY_TARGET} ${people.value} to see your first reminder`;
});
const subheading = computed(() => {
  const wanted = state.value?.goalSentence ? `${state.value.goalSentence} ` : "";
  if (mode.value === "fill") return `${wanted}Reminders need each ${people.value.replace(/s$/, "")}'s WhatsApp number and the date their next fee is due. Fill in what you know and save; you can come back for the rest.`;
  return `${wanted}We need their WhatsApp number and when the fee is due. Then we show you the exact reminder they'd get.`;
});
const winHeadline = computed(() => preview.value?.isSample ? `Here's what your ${people.value} will get` : (savedCount.value ? `🎉 ${savedCount.value} ${savedCount.value === 1 ? people.value.replace(/s$/, "") : people.value} saved` : "Your first reminder"));

function blankRow(): Row {
  return { key: nextKey++, memberId: null, name: "", phone: "", hadPhone: false, hadDue: false, plan: defaultPlan(), newPrice: "", newMonths: 1, dueDate: "", error: "" };
}
function defaultPlan() {
  const plans = state.value?.plans ?? [];
  if (plans.length === 1) return String(plans[0]!.id);
  return plans.length ? "" : "__new";
}

function buildRows() {
  const s = state.value!;
  if (s.pending.length) {
    rows.value = s.pending.map(m => ({
      key: nextKey++,
      memberId: m.id,
      name: m.name,
      phone: m.phone ?? "",
      hadPhone: !!m.phone?.trim(),
      hadDue: m.hasDueDate,
      plan: m.hasDueDate ? "" : defaultPlan(),
      newPrice: "",
      newMonths: 1,
      dueDate: "",
      error: "",
    }));
  }
  else {
    rows.value = Array.from({ length: READY_TARGET }, blankRow);
  }
}

async function load() {
  pendingState.value = true;
  try {
    state.value = await $fetch<State>(`/api/orgs/${orgId.value}/quick-add`);
    buildRows();
  }
  finally {
    pendingState.value = false;
  }
}
onMounted(async () => {
  await load();
  // Nobody added yet: show the reminder first (for a made-up member), then ask for members.
  if (mode.value === "new" && state.value?.counts.total === 0) await showSample();
});

async function showSample() {
  try {
    const p = await $fetch<{ preview: Preview | null; canSend: boolean }>(`/api/orgs/${orgId.value}/quick-add/preview`, { query: { sample: 1 } });
    if (!p.preview) return;
    preview.value = p.preview;
    canSend.value = p.canSend;
    view.value = "win";
    trackFunnelStep("quick_add_sample_first_shown", {});
  }
  catch {
    // No sample: the form still works.
  }
}

function rupees(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}
function planLabel(p: Plan) {
  return `${p.name} ${rupees(p.price)}`.replace(/(₹[\d,]+) \1$/, "$1");
}
/** Existing plans plus fees typed in other rows, so one new fee can be picked again below. */
function planOptions(row: Row) {
  const opts = (state.value?.plans ?? []).map(p => ({ value: String(p.id), label: planLabel(p) }));
  const typed = new Map<string, string>();
  for (const r of rows.value) {
    if (r === row || r.plan !== "__new") continue;
    const paise = Math.round(Number(r.newPrice.replace(/[,\s₹]/g, "")) * 100);
    if (paise > 0) typed.set(`new:${paise}:${r.newMonths}`, `${r.newMonths === 1 ? "Monthly" : r.newMonths === 12 ? "Yearly" : `${r.newMonths} months`} ${rupees(paise)}`);
  }
  if (row.plan.startsWith("new:") && !typed.has(row.plan)) typed.set(row.plan, "New fee");
  return [...opts, ...[...typed].map(([value, label]) => ({ value, label }))];
}

function rowFilled(r: Row) {
  if (!r.memberId && r.name.trim()) return true;
  return !!((!r.hadPhone && r.phone.trim()) || (!r.hadDue && r.dueDate));
}
const anyFilled = computed(() => rows.value.some(rowFilled));
function rowReady(r: Row) {
  const phone = r.hadPhone || r.phone.replace(/\D/g, "").length >= 10;
  const due = r.hadDue || (!!r.dueDate && (r.plan === "__new" ? Number(r.newPrice) > 0 : !!r.plan));
  return !!r.name.trim() && phone && due;
}

function addRow() {
  rows.value.push(blankRow());
}

async function save() {
  formError.value = "";
  savedNote.value = "";
  for (const r of rows.value) r.error = "";
  const send = rows.value
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => rowFilled(r));
  if (!send.length) return;
  const payload = send.map(({ r }) => {
    const row: Record<string, unknown> = {};
    if (r.memberId) row.memberId = r.memberId;
    else row.name = r.name.trim();
    if (!r.hadPhone && r.phone.trim()) row.phone = r.phone.trim();
    if (!r.hadDue && (r.dueDate || r.plan === "__new" && r.newPrice)) {
      if (r.plan === "__new") row.newPlan = { price: r.newPrice, months: r.newMonths };
      else if (r.plan.startsWith("new:")) {
        const [, paise, months] = r.plan.split(":");
        row.newPlan = { price: Number(paise) / 100, months: Number(months) };
      }
      else if (r.plan) row.planId = Number(r.plan);
      if (r.dueDate) row.dueDate = r.dueDate;
    }
    return row;
  });
  saving.value = true;
  try {
    const res = await $fetch<{ saved: number; errors: { index: number; error: string }[]; previewMemberId: number | null }>(`/api/orgs/${orgId.value}/quick-add`, {
      method: "POST",
      body: { rows: payload },
    });
    if (res.errors.length) {
      for (const e of res.errors) {
        const target = send[e.index];
        if (target) target.r.error = e.error;
      }
      formError.value = "Please check the rows marked in red.";
      return;
    }
    savedCount.value = res.saved;
    trackFunnelStep("quick_add_saved", { saved: res.saved, mode: mode.value, with_preview: !!res.previewMemberId });
    if (res.previewMemberId) {
      const p = await $fetch<{ preview: Preview | null; canSend: boolean }>(`/api/orgs/${orgId.value}/quick-add/preview`, { query: { memberId: res.previewMemberId } });
      if (p.preview) {
        preview.value = p.preview;
        canSend.value = p.canSend;
        view.value = "win";
        window.scrollTo({ top: 0 });
        trackFunnelStep("quick_add_preview_shown", {});
        await refreshState();
        return;
      }
    }
    savedNote.value = `Saved ${res.saved}. ${res.previewMemberId ? "" : `Add a WhatsApp number, plan and due date to see the reminder they'd get.`}`.trim();
    await load();
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    formError.value = err.data?.statusMessage || "Couldn't save. Please try again.";
  }
  finally {
    saving.value = false;
  }
}

async function refreshState() {
  state.value = await $fetch<State>(`/api/orgs/${orgId.value}/quick-add`).catch(() => state.value);
}

async function backToForm() {
  if (preview.value?.isSample) trackFunnelStep("quick_add_sample_to_form", { sent: !!sampleSentTo.value });
  view.value = "form";
  preview.value = null;
  sampleSentTo.value = "";
  savedNote.value = "";
  await load();
  window.scrollTo({ top: 0 });
}

async function sendSample() {
  if (!preview.value) return;
  sampleError.value = "";
  sending.value = true;
  try {
    const res = await $fetch<{ ok: boolean; sentTo: string }>(`/api/orgs/${orgId.value}/quick-add/sample`, {
      method: "POST",
      body: preview.value.isSample
        ? { sample: true, phone: ownerPhone.value || undefined }
        : { memberId: preview.value.memberId, phone: ownerPhone.value || undefined },
    });
    sampleSentTo.value = res.sentTo;
    trackFunnelStep("quick_add_sample_sent", { made_up: !!preview.value.isSample });
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    sampleError.value = err.data?.statusMessage || "Couldn't send it. Please try again.";
  }
  finally {
    sending.value = false;
  }
}

function firstWord(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

/** WhatsApp formatting for the preview: *bold*, _italic_, safely escaped. */
function waHtml(text: string) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, "$1<i>$2</i>");
}
</script>

<style scoped>
.qa-in {
  min-height: 48px;
  width: 100%;
  border-radius: 14px;
  border: 1.5px solid #cbd5da;
  background: #fff;
  padding: 10px 12px;
  font-size: 16px;
  color: #13232b;
}
.qa-in::placeholder { color: #64748b; }
input.qa-in:focus, select.qa-in:focus { outline: none; border-color: #0f766e; box-shadow: 0 0 0 3px #e3f3f0; }
</style>
