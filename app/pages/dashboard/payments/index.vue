<template>
  <div class="p-4 space-y-4">
    <div class="space-y-3 sm:flex sm:items-center sm:justify-between sm:space-y-0">
      <div class="flex items-center justify-between gap-3">
        <h1 class="text-xl font-bold text-slate-800">Payments</h1>
        <AppButton size="sm" class="whitespace-nowrap sm:hidden" @click="showRecordModal = true">+ Record payment</AppButton>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <NuxtLink to="/dashboard/payments/pending" class="inline-flex items-center whitespace-nowrap rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">Pending</NuxtLink>
        <button type="button" class="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200" @click="exportPayments">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" /></svg>
          Export
        </button>
        <span class="hidden sm:inline-flex">
          <AppButton class="whitespace-nowrap" @click="showRecordModal = true">Record Payment</AppButton>
        </span>
      </div>
    </div>

    <div v-if="pageError" class="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between">
      <p class="text-sm text-red-700">{{ pageError }}</p>
      <button type="button" class="text-sm font-medium text-red-700 hover:text-red-800" @click="pageError = ''">Dismiss</button>
    </div>

    <div v-if="payments.length === 0">
      <AppEmptyState title="No payments recorded" description="Payments will appear here when you record them from a member's page." />
    </div>

    <div v-else class="space-y-2">
      <AppCard v-for="p in payments" :key="p.id" class="!p-4 sm:!p-5">
        <div class="sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline justify-between gap-3">
              <p class="min-w-0 truncate font-medium text-slate-800" :title="p.memberName">{{ p.memberName }}</p>
              <p class="shrink-0 font-semibold text-slate-800 sm:hidden">{{ formatCurrency(p.amount) }}</p>
            </div>
            <p class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-600">
              <span class="whitespace-nowrap">{{ formatDate(p.date) }}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{{ methodLabel(p.method) }}</span>
            </p>
            <p v-if="p.notes" class="mt-1 text-xs text-slate-600 break-words">{{ p.notes }}</p>
          </div>
          <div class="mt-2 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 sm:mt-0 sm:justify-end sm:border-0 sm:pt-0">
            <p class="hidden shrink-0 pr-2 font-semibold text-slate-800 sm:block">{{ formatCurrency(p.amount) }}</p>
            <ReceiptActions :payment-id="p.id" class="-ml-2.5 sm:ml-0" />
            <AppMoreMenu
              v-if="isOwner"
              :label="`More actions for ${p.memberName}'s payment`"
              :items="paymentMenu"
              :loading="deletingPaymentId === p.id"
              @select="k => k === 'edit' ? openEditPayment(p) : deletePayment(p)"
            />
          </div>
        </div>
      </AppCard>
    </div>

    <AppPagination
      :page="pagination.page.value"
      :total-pages="pagination.totalPages.value"
      :total="pagination.total.value"
      :limit="pagination.limit"
      @update:page="pagination.goToPage"
    />

    <!-- Record Payment Modal -->
    <AppModal :open="showRecordModal" title="Record payment" @close="showRecordModal = false">
      <form class="space-y-4" @submit.prevent="submitPayment">
        <!-- Member Search -->
        <div class="relative">
          <AppInput
            v-model="memberSearch"
            label="Member"
            placeholder="Type a name or phone"
            @input="debouncedMemberSearch"
          />
          <div
            v-if="memberResults.length > 0 && memberSearch.trim()"
            class="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto"
          >
            <button
              v-for="m in memberResults"
              :key="m.id"
              type="button"
              class="w-full text-left px-3 py-2 text-sm hover:bg-primary-50 transition-colors"
              @click="selectPaymentMember(m)"
            >
              <span class="font-medium text-slate-800">{{ m.name }}</span>
              <span v-if="m.phone" class="text-slate-600 ml-2">{{ m.phone }}</span>
            </button>
          </div>
        </div>
        <div v-if="selectedMember" class="flex items-center gap-2 bg-primary-50 rounded-lg px-3 py-2">
          <span class="text-sm text-primary-700 font-medium">{{ selectedMember.name }}</span>
          <span v-if="selectedFee" class="text-xs text-slate-700">{{ selectedFee }}</span>
          <button type="button" class="text-primary-500 hover:text-primary-700 text-xs" @click="clearPaymentMember">&times;</button>
        </div>

        <AppInput v-model="paymentForm.amount" label="Amount (₹)" type="number" required />
        <AppInput v-model="paymentForm.date" label="Date" type="date" required />
        <p v-if="futurePaymentWarning(paymentForm.date)" class="-mt-2 text-sm text-amber-800">{{ futurePaymentWarning(paymentForm.date) }}</p>
        <AppSelect
          v-model="paymentForm.method"
          label="Paid by"
          :options="[
            { value: 'cash', label: 'Cash' },
            { value: 'upi', label: 'UPI' },
            { value: 'card', label: 'Card' },
            { value: 'bank_transfer', label: 'Bank Transfer' },
          ]"
        />
        <AppInput v-model="paymentForm.notes" label="Notes" placeholder="Optional" />

        <div v-if="paymentError" class="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <p class="text-sm text-red-700">{{ paymentError }}</p>
        </div>

        <div class="flex gap-2 justify-end">
          <AppButton variant="secondary" @click="showRecordModal = false">Cancel</AppButton>
          <AppButton type="submit" :loading="submittingPayment" :disabled="!selectedMember">Save</AppButton>
        </div>
      </form>
    </AppModal>

    <AppModal :open="showEditModal" title="Edit payment" @close="showEditModal = false">
      <form class="space-y-4" @submit.prevent="savePaymentEdit">
        <p class="text-sm text-slate-600">Payment for <strong class="text-slate-800">{{ editingPayment?.memberName }}</strong></p>
        <AppInput v-model="editForm.amount" label="Amount (₹)" type="number" required />
        <AppInput v-model="editForm.date" label="Date" type="date" required />
        <p v-if="futurePaymentWarning(editForm.date)" class="-mt-2 text-sm text-amber-800">{{ futurePaymentWarning(editForm.date) }}</p>
        <AppSelect v-model="editForm.method" label="Paid by" :options="paymentMethodOptions" />
        <AppInput v-model="editForm.notes" label="Notes" placeholder="Optional" />
        <div v-if="editError" class="bg-red-50 border border-red-200 rounded-lg px-3 py-2"><p class="text-sm text-red-700">{{ editError }}</p></div>
        <div class="flex gap-2 justify-end">
          <AppButton variant="secondary" @click="showEditModal = false">Cancel</AppButton>
          <AppButton type="submit" :loading="savingEdit">Save Changes</AppButton>
        </div>
      </form>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "dashboard", middleware: "org-required" });

const { orgId, currentOrg } = useOrg();
const isOwner = computed(() => currentOrg.value?.role === "owner");
const { formatCurrency } = useFormatCurrency();
const { formatDate } = useFormatDate();

function exportPayments() {
  window.location.href = `/api/orgs/${orgId.value}/payments/export`;
}

interface PaymentRow {
  id: number;
  amount: number;
  date: string;
  method: string;
  notes: string | null;
  memberName: string;
  memberId: number;
  subscriptionId: number | null;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const pagination = usePagination(30);

const query = computed(() => {
  return { page: pagination._page.value };
});

const { data: paymentsData, refresh: refreshPayments } = await useFetch<{ payments: PaymentRow[]; pagination: PaginationMeta }>(
  `/api/orgs/${orgId.value}/payments`,
  { query },
);
const payments = computed(() => paymentsData.value?.payments ?? []);

watch(paymentsData, (val) => {
  pagination.updateFromResponse(val?.pagination);
}, { immediate: true });

// Record Payment Modal
const showRecordModal = ref(false);
const memberSearch = ref("");
const memberResults = ref<SearchMember[]>([]);
const selectedMember = ref<{ id: number; name: string } | null>(null);
const submittingPayment = ref(false);
const paymentError = ref("");
const pageError = ref("");
const showEditModal = ref(false);
const editingPayment = ref<PaymentRow | null>(null);
const savingEdit = ref(false);
const deletingPaymentId = ref<number | null>(null);
const editError = ref("");

const today = todayLocal();
const paymentForm = reactive({
  amount: "",
  date: today,
  method: "cash",
  notes: "",
});
const editForm = reactive({ amount: "", date: today, method: "cash", notes: "" });
const paymentMenu = [{ key: "edit", label: "Edit payment" }, { key: "delete", label: "Delete", danger: true }];
function methodLabel(method: string) {
  return paymentMethodOptions.find(o => o.value === method)?.label ?? method;
}
const paymentMethodOptions = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank Transfer" },
];

let searchTimeout: ReturnType<typeof setTimeout> | null = null;
function debouncedMemberSearch() {
  if (searchTimeout) clearTimeout(searchTimeout);
  searchTimeout = setTimeout(async () => {
    const q = memberSearch.value.trim();
    if (q.length < 2) { memberResults.value = []; return; }
    try {
      const data = await $fetch<{ members: SearchMember[] }>(
        `/api/orgs/${orgId.value}/members`,
        { query: { search: q, status: "active", limit: 10 } },
      );
      memberResults.value = data.members;
    } catch {
      memberResults.value = [];
    }
  }, 300);
}

interface SearchMember {
  id: number;
  name: string;
  phone: string | null;
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
  subscriptionAmount?: number | null;
  subscriptionPaid?: number | null;
  paymentStatus?: string | null;
}
/** What the picked member owes, so the amount is filled in for them. */
const selectedFee = ref("");
function selectPaymentMember(m: SearchMember) {
  selectedMember.value = m;
  memberSearch.value = "";
  memberResults.value = [];
  const fee = feeStatus(m.subscriptionEndDate
    ? { startDate: m.subscriptionStartDate ?? null, endDate: m.subscriptionEndDate, paymentStatus: m.paymentStatus ?? null, amount: m.subscriptionAmount, totalPaid: m.subscriptionPaid }
    : null);
  selectedFee.value = fee.action === "set" ? "" : fee.label;
  if (fee.action === "pay" && fee.owed > 0 && !paymentForm.amount) paymentForm.amount = String(fee.owed / 100);
}

function clearPaymentMember() {
  selectedMember.value = null;
  selectedFee.value = "";
}

const { parseCurrencyToInt } = useFormatCurrency();

const receiptNudge = useReceiptNudge();
async function submitPayment() {
  if (!selectedMember.value || !confirmPaymentDate(paymentForm.date)) return;
  submittingPayment.value = true;
  paymentError.value = "";
  try {
    const memberName = selectedMember.value.name;
    const res = await $fetch<{ payment: { id: number } }>(`/api/orgs/${orgId.value}/payments`, {
      method: "POST",
      body: {
        memberId: selectedMember.value.id,
        amount: parseCurrencyToInt(Number(paymentForm.amount)),
        date: paymentForm.date,
        method: paymentForm.method,
        notes: paymentForm.notes || null,
      },
    });
    showRecordModal.value = false;
    receiptNudge.show(res.payment?.id, memberName);
    selectedMember.value = null;
    paymentForm.amount = "";
    paymentForm.date = todayLocal();
    paymentForm.method = "cash";
    paymentForm.notes = "";
    // Refresh payments list
    await refreshNuxtData();
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string }; message?: string };
    paymentError.value = e.data?.statusMessage || e.message || "Failed to record payment";
  } finally {
    submittingPayment.value = false;
  }
}
function openEditPayment(payment: PaymentRow) {
  editingPayment.value = payment;
  editForm.amount = String(payment.amount / 100);
  editForm.date = payment.date;
  editForm.method = payment.method;
  editForm.notes = payment.notes || "";
  editError.value = "";
  showEditModal.value = true;
}

async function savePaymentEdit() {
  if (!editingPayment.value || !confirmPaymentDate(editForm.date)) return;
  savingEdit.value = true;
  editError.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/payments/${editingPayment.value.id}`, {
      method: "PUT",
      body: {
        amount: parseCurrencyToInt(Number(editForm.amount)),
        date: editForm.date,
        method: editForm.method,
        notes: editForm.notes || null,
      },
    });
    showEditModal.value = false;
    await refreshPayments();
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string }; message?: string };
    editError.value = e.data?.statusMessage || e.message || "Failed to update payment";
  } finally {
    savingEdit.value = false;
  }
}

async function deletePayment(payment: PaymentRow) {
  if (!confirm(`Delete the ${formatCurrency(payment.amount)} payment for ${payment.memberName}? This cannot be undone.`)) return;
  deletingPaymentId.value = payment.id;
  pageError.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/payments/${payment.id}`, { method: "DELETE" });
    await refreshPayments();
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string }; message?: string };
    pageError.value = e.data?.statusMessage || e.message || "Failed to delete payment";
  } finally {
    deletingPaymentId.value = null;
  }
}

</script>
