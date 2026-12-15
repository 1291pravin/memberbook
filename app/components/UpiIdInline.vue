<template>
  <form class="flex flex-col gap-2 sm:flex-row sm:items-start" data-testid="upi-inline" @submit.prevent="save">
    <div class="flex-1">
      <label :for="inputId" class="sr-only">Your UPI ID</label>
      <input
        :id="inputId"
        v-model="upi"
        type="text"
        inputmode="email"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        placeholder="e.g. 9876543210@ybl"
        class="block w-full rounded-full border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder-slate-500 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 sm:text-sm"
      >
      <p v-if="error" class="mt-1 px-2 text-sm text-danger-600" role="alert">{{ error }}</p>
      <p v-else class="mt-1 px-2 text-xs text-slate-600">Find it in PhonePe, Google Pay or Paytm under your profile.</p>
    </div>
    <AppButton type="submit" size="sm" class="!py-2.5" :loading="saving">Save UPI ID</AppButton>
  </form>
</template>

<script setup lang="ts">
// Type the UPI ID right where it's asked for, instead of going to Settings → Fees due → Payment settings.
const emit = defineEmits<{ saved: [upiId: string] }>();
const { orgId } = useOrg();
const inputId = useId();
const upi = ref("");
const saving = ref(false);
const error = ref("");

async function save() {
  error.value = "";
  const value = upi.value.trim().replace(/\s+/g, "");
  if (!value) {
    error.value = "Type your UPI ID, like 9876543210@ybl.";
    return;
  }
  if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(value)) {
    error.value = "That doesn't look like a UPI ID. It should look like name@bank, e.g. 9876543210@ybl.";
    return;
  }
  saving.value = true;
  try {
    await $fetch(`/api/orgs/${orgId.value}/collections/settings`, { method: "PUT", body: { upiId: value } });
    emit("saved", value);
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    error.value = err.data?.statusMessage || "Couldn't save it. Please try again.";
  }
  finally {
    saving.value = false;
  }
}
</script>
