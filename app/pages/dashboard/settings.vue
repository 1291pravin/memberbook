<template>
  <div class="p-4 space-y-6 max-w-2xl">
    <h1 class="text-xl font-bold text-slate-800">Settings</h1>

    <!-- Org Info -->
    <AppCard title="Organization">
      <form class="space-y-4" @submit.prevent="saveOrg">
        <AppInput v-model="orgForm.name" label="Business Name" required />
        <AppSelect
          v-model="orgForm.type"
          label="Business Type"
          :options="businessTypes"
        />
        <AppButton type="submit" size="sm" :loading="savingOrg">Save</AppButton>
      </form>
    </AppCard>

    <!-- Getting paid (owner only): UPI ID and reminders live on the Fees due page -->
    <AppCard v-if="isOwner" title="Getting paid">
      <dl class="space-y-2 text-sm">
        <div class="flex items-center justify-between gap-3">
          <dt class="text-slate-600">UPI ID</dt>
          <dd class="min-w-0 truncate font-medium" :class="payments?.settings.upiId ? 'text-slate-800' : 'text-warning-700'">
            {{ payments?.settings.upiId || "Not added yet" }}
          </dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-slate-600">Automatic WhatsApp reminders</dt>
          <dd class="font-medium text-slate-800">{{ payments?.settings.autoRemindersEnabled ? "On" : "Off" }}</dd>
        </div>
      </dl>
      <div class="-ml-2.5 mt-2 border-t border-slate-100 pt-2">
        <AppAction icon="settings" to="/dashboard/collections?settings=1">
          {{ payments?.settings.upiId ? "Change UPI and reminders" : "Add your UPI ID" }}
        </AppAction>
      </div>
    </AppCard>

    <!-- Staff Management -->
    <AppCard title="Staff Members">
      <!-- Invite via WhatsApp (owner only) -->
      <div v-if="isOwner" class="mb-3 pb-3 border-b border-slate-100">
        <p class="text-sm text-slate-600">Invite staff with a WhatsApp link.</p>
        <AppAction icon="whatsapp" tone="whatsapp" class="-ml-2.5 mt-1" @click="showInviteModal = true">
          Invite staff
        </AppAction>
      </div>

      <div class="space-y-3">
        <div v-for="s in staff" :key="s.id" class="flex items-center justify-between gap-2 py-2 border-b border-slate-100 last:border-0">
          <div class="min-w-0">
            <p class="truncate text-sm font-medium text-slate-800">{{ s.name }}</p>
            <p class="truncate text-xs text-slate-600">{{ s.email }}</p>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            <AppBadge :color="s.role === 'owner' ? 'blue' : 'gray'">{{ s.role }}</AppBadge>
            <AppMoreMenu
              v-if="s.role !== 'owner' && isOwner"
              :label="`More actions for ${s.name}`"
              :items="[{ key: 'remove', label: 'Remove from staff', danger: true }]"
              @select="removeStaff(s.id)"
            />
          </div>
        </div>
        <div v-if="staff.length === 0" class="text-sm text-slate-600">No staff added yet.</div>
      </div>
    </AppCard>

    <!-- Subscription Settings (owner only) -->
    <AppCard v-if="isOwner" title="Subscription Settings">
      <form class="space-y-4" @submit.prevent="saveSubscriptionSettings">
        <div>
          <div class="flex items-center">
            <label class="block text-sm font-medium text-slate-700">Grace Period (days)</label>
            <AppHelpIcon>
              When a subscription expires, the member will still show as "active" for this many extra days. Useful if you want to give members time to renew without losing access. Set to 0 to disable.
            </AppHelpIcon>
          </div>
          <AppInput
            v-model="subscriptionForm.gracePeriodDays"
            type="number"
            min="0"
            placeholder="0"
            class="mt-1"
          />
        </div>
        <AppButton type="submit" size="sm" :loading="savingSubscriptionSettings">Save</AppButton>
      </form>
    </AppCard>

    <!-- Business details and GST invoices (owner only) -->
    <AppCard v-if="isOwner" title="Business details and GST">
      <form class="space-y-4" @submit.prevent="saveGst">
        <AppInput v-model="gstForm.ownerWhatsapp" label="Business WhatsApp number" type="tel" placeholder="98765 43210" />
        <AppInput v-model="gstForm.gstAddress" label="Business address" placeholder="Shop no., street, area, city" />
        <p class="text-xs text-slate-600 -mt-2">Shown on receipts and your free business page.</p>
        <p class="pt-2 text-sm text-slate-600">
          Registered for GST? Add your GSTIN and every receipt becomes a tax invoice with CGST and SGST shown. Leave it empty if you're not registered.
        </p>
        <AppInput v-model="gstForm.gstin" label="GSTIN" placeholder="e.g. 27ABCDE1234F1Z5" maxlength="15" />
        <AppSelect
          v-model="gstForm.gstRate"
          label="GST rate (your prices include it)"
          :options="[
            { value: '18', label: '18% (gyms, coaching, most services)' },
            { value: '12', label: '12%' },
            { value: '5', label: '5%' },
            { value: '28', label: '28%' },
          ]"
        />
        <p v-if="gstMessage" class="text-sm" :class="gstError ? 'text-danger-700' : 'text-primary-700'" role="status">{{ gstMessage }}</p>
        <AppButton type="submit" size="sm" :loading="savingGst">Save</AppButton>
      </form>
    </AppCard>

    <!-- Expense Categories (owner only) -->
    <AppCard v-if="isOwner" title="Expense Categories">
      <p class="text-sm text-slate-600 mb-3">
        Manage expense categories for tracking business expenses.
      </p>
      <div class="space-y-1 mb-2">
        <div v-for="cat in categories" :key="cat.id" class="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
          <div class="flex items-center gap-2">
            <AppBadge :color="cat.color">{{ cat.name }}</AppBadge>
            <span v-if="cat.isSystem" class="text-xs text-slate-600">(default)</span>
          </div>
          <div v-if="!cat.isSystem" class="flex items-center gap-0.5">
            <AppAction icon="edit" @click="editCategory(cat)">Edit</AppAction>
            <AppMoreMenu
              :label="`More actions for ${cat.name}`"
              :items="[{ key: 'toggle', label: cat.isActive ? 'Deactivate' : 'Activate', danger: cat.isActive }]"
              @select="toggleCategoryStatus(cat)"
            />
          </div>
        </div>
        <div v-if="categories.length === 0" class="text-sm text-slate-600">No categories yet.</div>
      </div>
      <AppAction icon="plus" class="-ml-2.5" @click="showAddCategoryModal = true">
        Add category
      </AppAction>
    </AppCard>

    <!-- Sample Data (owner only) -->
    <AppCard v-if="isOwner" title="Sample Data">
      <p class="text-sm text-slate-600 mb-3">
        {{ hasDemoData
          ? 'Your organization is currently using sample data. Clear it when you\'re ready to add real members.'
          : 'Load realistic sample data to see how MemberBook looks with members, subscriptions, and payments.' }}
      </p>
      <div class="flex items-center gap-3">
        <AppAction
          v-if="hasDemoData"
          tone="danger"
          class="-ml-2.5"
          :loading="clearingDemo"
          @click="clearDemoData"
        >
          Clear sample data
        </AppAction>
        <AppAction
          v-else
          icon="download"
          class="-ml-2.5"
          :loading="loadingDemo"
          @click="loadDemoData"
        >
          Load sample data
        </AppAction>
        <p v-if="demoMessage" class="text-sm" :class="demoMessageError ? 'text-red-600' : 'text-green-600'">{{ demoMessage }}</p>
      </div>
    </AppCard>

    <!-- Add/Edit Category Modal -->
    <AppModal :open="showAddCategoryModal" :title="editingCategory ? 'Edit Category' : 'Add Category'" @close="closeCategoryModal">
      <form class="space-y-4" @submit.prevent="saveCategory">
        <AppInput v-model="categoryForm.name" label="Category Name" required />
        <AppInput v-model="categoryForm.description" label="Description (Optional)" />
        <AppSelect
          v-model="categoryForm.color"
          label="Color"
          :options="colorOptions"
        />
        <div class="flex gap-2">
          <AppButton type="submit" size="sm" :loading="savingCategory">
            {{ editingCategory ? 'Update' : 'Add' }}
          </AppButton>
          <AppButton type="button" size="sm" variant="secondary" @click="closeCategoryModal">
            Cancel
          </AppButton>
        </div>
        <p v-if="categoryError" class="text-sm text-red-600">{{ categoryError }}</p>
      </form>
    </AppModal>

    <!-- Invite Modal -->
    <AppModal :open="showInviteModal" title="Staff Invitations" size="lg" @close="showInviteModal = false">
      <div class="space-y-4">
        <!-- Generate new invite -->
        <div class="pb-4 border-b border-slate-100">
          <AppButton size="sm" :loading="generatingInvite" @click="generateInvite">
            Generate New Invitation
          </AppButton>
          <p v-if="inviteError" class="mt-2 text-sm text-red-600">{{ inviteError }}</p>
          <p v-if="copySuccess" class="mt-2 text-sm text-green-600">{{ copySuccess }}</p>
          <p v-if="copyError" class="mt-2 text-sm text-red-600">{{ copyError }}</p>
          <p class="mt-1 text-xs text-slate-600">
            {{ pendingInvites.length }} / 10 pending invitations
          </p>
        </div>

        <!-- Active (pending) invites -->
        <div>
          <h4 class="text-sm font-semibold text-slate-800 mb-3">Active Invitations</h4>
          <div v-if="pendingInvites.length === 0">
            <AppEmptyState title="No active invitations" />
          </div>
          <div v-else class="space-y-3">
            <div
              v-for="invite in pendingInvites"
              :key="invite.id"
              class="p-3 bg-slate-50 rounded-lg border border-slate-200"
            >
              <div class="flex items-start justify-between mb-2">
                <div class="flex-1">
                  <div class="flex items-center gap-2">
                    <AppBadge color="blue">{{ invite.status }}</AppBadge>
                    <span class="text-xs text-slate-600">
                      Expires {{ formatExpiry(invite.expiresAt) }}
                    </span>
                  </div>
                  <p class="text-xs text-slate-600 mt-1">
                    Created {{ formatDateTime(invite.createdAt) }}
                  </p>
                </div>
              </div>
              <div class="-ml-2.5 flex flex-wrap items-center gap-1">
                <AppAction icon="whatsapp" tone="whatsapp" @click="sendViaWhatsApp(invite)">WhatsApp</AppAction>
                <AppAction icon="receipt" @click="copyInviteLink(invite)">Copy link</AppAction>
                <AppAction tone="danger" @click="revokeInvite(invite.id)">Revoke</AppAction>
              </div>
            </div>
          </div>
        </div>

        <!-- Used invites (collapsible) -->
        <div>
          <button
            class="flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-slate-700"
            @click="showUsedInvites = !showUsedInvites"
          >
            <svg
              class="w-4 h-4 transition-transform"
              :class="{ 'rotate-90': showUsedInvites }"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
            Used Invitations ({{ usedInvites.length }})
          </button>
          <div v-if="showUsedInvites" class="mt-3 space-y-2">
            <div v-if="usedInvites.length === 0" class="text-sm text-slate-600">
              No used invitations
            </div>
            <div
              v-for="invite in usedInvites"
              v-else
              :key="invite.id"
              class="p-3 bg-slate-50 rounded-lg border border-slate-200"
            >
              <div class="flex items-center gap-2 mb-1">
                <AppBadge :color="invite.status === 'accepted' ? 'green' : 'red'">
                  {{ invite.status }}
                </AppBadge>
              </div>
              <p class="text-xs text-slate-600">
                Created {{ formatDateTime(invite.createdAt) }}
              </p>
              <p v-if="invite.acceptedAt && invite.acceptedBy" class="text-xs text-slate-600 mt-1">
                Accepted by {{ invite.acceptedBy.name }} on {{ formatDateTime(invite.acceptedAt) }}
              </p>
              <p v-if="invite.revokedAt" class="text-xs text-slate-600 mt-1">
                Revoked on {{ formatDateTime(invite.revokedAt) }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "dashboard", middleware: "org-required" });

const { orgId, currentOrg } = useOrg();
const { getInviteMessage } = useWhatsApp();
const { copyToClipboard } = useClipboard();

const businessTypes = [
  { value: "gym", label: "Gym / Fitness Center" },
  { value: "library", label: "Library" },
  { value: "tuition", label: "Tuition / Coaching Center" },
  { value: "clinic", label: "Clinic / Physio" },
  { value: "studio", label: "Yoga / Dance / Classes" },
  { value: "other", label: "Other" },
];

interface StaffMember {
  id: number;
  userId: number;
  name: string;
  email: string;
  role: string;
}

interface Invite {
  id: number;
  token: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  acceptedAt?: string;
  revokedAt?: string;
  invitedBy: { name: string; email: string };
  acceptedBy?: { name: string; email: string } | null;
  revokedBy?: { name: string; email: string } | null;
}

const orgForm = reactive({ name: currentOrg.value?.name || "", type: currentOrg.value?.type || "" });
const savingOrg = ref(false);

const subscriptionForm = reactive({ gracePeriodDays: String(currentOrg.value?.gracePeriodDays ?? 0) });
const savingSubscriptionSettings = ref(false);

const gstForm = reactive({ gstin: "", gstRate: "18", gstAddress: "", ownerWhatsapp: "" });
const savingGst = ref(false);
const gstMessage = ref("");
const gstError = ref(false);

async function loadGst() {
  try {
    const { org } = await $fetch<{ org: { gstin: string | null; gstRate: number; gstAddress: string | null; ownerWhatsapp: string | null } }>(`/api/orgs/${orgId.value}`);
    gstForm.gstin = org.gstin ?? "";
    gstForm.gstRate = String(org.gstRate ?? 18);
    gstForm.gstAddress = org.gstAddress ?? "";
    gstForm.ownerWhatsapp = org.ownerWhatsapp ?? "";
  }
  catch { /* the card still works empty */ }
}

async function saveGst() {
  savingGst.value = true;
  gstMessage.value = "";
  gstError.value = false;
  try {
    await $fetch(`/api/orgs/${orgId.value}`, {
      method: "PUT",
      body: { gstin: gstForm.gstin, gstRate: Number(gstForm.gstRate), gstAddress: gstForm.gstAddress, ownerWhatsapp: gstForm.ownerWhatsapp },
    });
    gstMessage.value = gstForm.gstin ? "Saved. Receipts are now GST tax invoices." : "Saved.";
  }
  catch (err) {
    gstError.value = true;
    gstMessage.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || "Could not save.";
  }
  finally {
    savingGst.value = false;
  }
}

onMounted(() => {
  if (isOwner.value) loadGst();
});

const showInviteModal = ref(false);
const generatingInvite = ref(false);
const inviteError = ref("");
const showUsedInvites = ref(false);
const copySuccess = ref("");
const copyError = ref("");

const isOwner = computed(() => currentOrg.value?.role === "owner");

const { data: payments } = useFetch<{ settings: { upiId: string | null; autoRemindersEnabled: boolean } }>(
  `/api/orgs/${orgId.value}/collections`,
  { lazy: true, server: false, pick: ["settings"] },
);

// Demo data
const demoStatusReq = useFetch<{ hasDemoData: boolean }>(
  `/api/orgs/${orgId.value}/demo-data`,
);
const { data: demoStatus, refresh: refreshDemoStatus } = demoStatusReq;
const hasDemoData = computed(() => demoStatus.value?.hasDemoData ?? false);
const loadingDemo = ref(false);
const clearingDemo = ref(false);
const demoMessage = ref("");
const demoMessageError = ref(false);

async function loadDemoData() {
  loadingDemo.value = true;
  demoMessage.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/demo-data`, { method: "POST" });
    await refreshDemoStatus();
    demoMessage.value = "Sample data loaded successfully!";
    demoMessageError.value = false;
    setTimeout(() => { demoMessage.value = ""; }, 5000);
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    demoMessage.value = err.data?.statusMessage || "Failed to load sample data";
    demoMessageError.value = true;
    setTimeout(() => { demoMessage.value = ""; }, 5000);
  } finally {
    loadingDemo.value = false;
  }
}

async function clearDemoData() {
  clearingDemo.value = true;
  demoMessage.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/demo-data`, { method: "DELETE" });
    await refreshDemoStatus();
    demoMessage.value = "Sample data cleared successfully!";
    demoMessageError.value = false;
    setTimeout(() => { demoMessage.value = ""; }, 5000);
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    demoMessage.value = err.data?.statusMessage || "Failed to clear sample data";
    demoMessageError.value = true;
    setTimeout(() => { demoMessage.value = ""; }, 5000);
  } finally {
    clearingDemo.value = false;
  }
}

// Expense categories
interface Category {
  id: number;
  name: string;
  description: string | null;
  color: string;
  isActive: boolean;
  isSystem: boolean;
}

const categoriesDataReq = useFetch<{ categories: Category[] }>(
  `/api/orgs/${orgId.value}/expense-categories`
);
const { data: categoriesData, refresh: refreshCategories } = categoriesDataReq;
const categories = computed(() => categoriesData.value?.categories ?? []);

const showAddCategoryModal = ref(false);
const editingCategory = ref<Category | null>(null);
const categoryForm = reactive({ name: "", description: "", color: "blue" });
const savingCategory = ref(false);
const categoryError = ref("");

const colorOptions = [
  { value: "blue", label: "Blue" },
  { value: "purple", label: "Purple" },
  { value: "green", label: "Green" },
  { value: "orange", label: "Orange" },
  { value: "pink", label: "Pink" },
  { value: "yellow", label: "Yellow" },
  { value: "red", label: "Red" },
  { value: "indigo", label: "Indigo" },
  { value: "cyan", label: "Cyan" },
  { value: "slate", label: "Slate" },
];

function editCategory(cat: Category) {
  editingCategory.value = cat;
  categoryForm.name = cat.name;
  categoryForm.description = cat.description || "";
  categoryForm.color = cat.color;
  showAddCategoryModal.value = true;
}

function closeCategoryModal() {
  showAddCategoryModal.value = false;
  editingCategory.value = null;
  categoryForm.name = "";
  categoryForm.description = "";
  categoryForm.color = "blue";
  categoryError.value = "";
}

async function saveCategory() {
  savingCategory.value = true;
  categoryError.value = "";
  try {
    if (editingCategory.value) {
      await $fetch(`/api/orgs/${orgId.value}/expense-categories/${editingCategory.value.id}`, {
        method: "PUT",
        body: categoryForm,
      });
    } else {
      await $fetch(`/api/orgs/${orgId.value}/expense-categories`, {
        method: "POST",
        body: categoryForm,
      });
    }
    await refreshCategories();
    closeCategoryModal();
  } catch (e: any) {
    categoryError.value = e.data?.statusMessage || "Failed to save category";
  } finally {
    savingCategory.value = false;
  }
}

async function toggleCategoryStatus(cat: Category) {
  try {
    await $fetch(`/api/orgs/${orgId.value}/expense-categories/${cat.id}`, {
      method: "PUT",
      body: { isActive: !cat.isActive },
    });
    await refreshCategories();
  } catch (e: any) {
    alert(e.data?.statusMessage || "Failed to update category");
  }
}

const staffDataReq = useFetch<{ staff: StaffMember[] }>(
  `/api/orgs/${orgId.value}/staff`,
);
const { data: staffData, refresh: refreshStaff } = staffDataReq;
const staff = computed(() => staffData.value?.staff ?? []);

const invitesDataReq = useFetch<{ invites: Invite[] }>(
  `/api/orgs/${orgId.value}/invites`,
  { immediate: false },
);
const { data: invitesData, refresh: refreshInvites } = invitesDataReq;
// Requests above were started without awaiting so they run in parallel;
// wait for all of them here (keeps SSR and navigation behaviour the same).
await Promise.all([demoStatusReq, categoriesDataReq, staffDataReq, invitesDataReq]);

const pendingInvites = computed(() => {
  const now = new Date().toISOString();
  return (invitesData.value?.invites ?? []).filter(
    (inv) => inv.status === "pending" && inv.expiresAt > now
  );
});

const usedInvites = computed(() => {
  return (invitesData.value?.invites ?? []).filter(
    (inv) => inv.status !== "pending" || inv.expiresAt <= new Date().toISOString()
  );
});

async function saveOrg() {
  savingOrg.value = true;
  await $fetch(`/api/orgs/${orgId.value}`, {
    method: "PUT",
    body: orgForm,
  });
  savingOrg.value = false;
}

async function saveSubscriptionSettings() {
  savingSubscriptionSettings.value = true;
  await $fetch(`/api/orgs/${orgId.value}`, {
    method: "PUT",
    body: { gracePeriodDays: Number(subscriptionForm.gracePeriodDays) },
  });
  savingSubscriptionSettings.value = false;
}

async function removeStaff(membershipId: number) {
  await $fetch(`/api/orgs/${orgId.value}/staff/${membershipId}`, {
    method: "DELETE",
  });
  await refreshStaff();
}

async function generateInvite() {
  generatingInvite.value = true;
  inviteError.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/invites`, {
      method: "POST",
    });
    await refreshInvites();
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    inviteError.value = err.data?.statusMessage || "Failed to generate invitation";
  } finally {
    generatingInvite.value = false;
  }
}

async function copyInviteLink(invite: Invite) {
  copySuccess.value = "";
  copyError.value = "";
  const url = `${window.location.origin}/invite/${invite.token}`;
  const success = await copyToClipboard(url);
  if (success) {
    copySuccess.value = "Invitation link copied to clipboard!";
    setTimeout(() => { copySuccess.value = ""; }, 3000);
  } else {
    copyError.value = "Failed to copy link";
    setTimeout(() => { copyError.value = ""; }, 3000);
  }
}

function sendViaWhatsApp(invite: Invite) {
  const url = `${window.location.origin}/invite/${invite.token}`;
  const message = getInviteMessage(currentOrg.value?.name || "MemberBook", url);
  // For WhatsApp web, we don't need a phone number - just send the message
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(whatsappUrl, "_blank");
}

async function revokeInvite(inviteId: number) {
  if (!confirm("Are you sure you want to revoke this invitation?")) {
    return;
  }
  inviteError.value = "";
  try {
    await $fetch(`/api/orgs/${orgId.value}/invites/${inviteId}`, {
      method: "DELETE",
    });
    await refreshInvites();
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    inviteError.value = err.data?.statusMessage || "Failed to revoke invitation";
  }
}

const { formatDateTime } = useFormatDate();

function formatExpiry(dateStr: string): string {
  const expiry = new Date(dateStr);
  const now = new Date();
  const diffMs = expiry.getTime() - now.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (diffHours > 24) {
    return `in ${Math.floor(diffHours / 24)} days`;
  } else if (diffHours > 0) {
    return `in ${diffHours}h ${diffMins}m`;
  } else if (diffMins > 0) {
    return `in ${diffMins} minutes`;
  } else {
    return "expired";
  }
}

// Load invites when modal opens
watch(showInviteModal, (isOpen) => {
  if (isOpen) {
    refreshInvites();
  }
});
</script>
