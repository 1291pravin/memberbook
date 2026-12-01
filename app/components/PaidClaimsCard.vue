<template>
  <!-- Members who tapped "I have paid" on a pay link and the owner hasn't checked yet -->
  <AppCard v-if="items.length" class="!border-amber-300 !bg-amber-50 !p-4">
    <p class="text-sm font-semibold text-slate-800">
      {{ items.length }} {{ items.length === 1 ? `${t.memberLower} says they've` : `${t.membersLower} say they've` }} paid
    </p>
    <p class="mt-0.5 text-sm text-slate-700">They tapped "I have paid" on the pay link. Check your UPI app or bank for the money, then tap Confirm paid. If it hasn't come, tap Not received and their reminders start again.</p>
    <ul class="mt-2 divide-y divide-amber-200">
      <li v-for="item in items" :key="item.key" class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
        <div class="min-w-0 flex-1 basis-40">
          <NuxtLink :to="`/dashboard/members/${item.memberId}`" class="block truncate text-sm font-medium text-slate-800 hover:underline">{{ item.memberName }}</NuxtLink>
          <p class="text-xs text-slate-600">{{ formatCurrency(item.amount) }} &middot; tapped {{ claimTime(item.claimedAt) }}</p>
        </div>
        <div class="-mx-2.5 flex shrink-0 items-center">
          <AppAction icon="x" :loading="clearing === item.key" @click="notReceived(item)">Not received</AppAction>
          <AppAction icon="check" @click="emit('confirm', item)">Confirm paid</AppAction>
        </div>
      </li>
    </ul>
    <p v-if="error" class="mt-1 text-sm text-red-700">{{ error }}</p>
  </AppCard>
</template>

<script setup lang="ts">
export interface PaidClaimItem {
  key: string;
  kind: "due" | "renewal";
  subscriptionId: number;
  memberId: number;
  memberName: string;
  amount: number;
  claimedAt: string;
}

defineProps<{ items: PaidClaimItem[] }>();
const emit = defineEmits<{ confirm: [item: PaidClaimItem]; changed: [] }>();

const t = useTerminology();
const { formatCurrency } = useFormatCurrency();
const { orgId } = useOrg();

function claimTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

// The owner checked and the money hasn't come: clear the claim so reminders resume.
const clearing = ref<string | null>(null);
const error = ref("");
async function notReceived(item: PaidClaimItem) {
  error.value = "";
  clearing.value = item.key;
  try {
    await $fetch(`/api/orgs/${orgId.value}/collections/not-received`, {
      method: "POST",
      body: { subscriptionId: item.subscriptionId, kind: item.kind },
    });
    emit("changed");
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string } };
    error.value = e?.data?.statusMessage || "Could not update this. Try again.";
  }
  finally {
    clearing.value = null;
  }
}
</script>
