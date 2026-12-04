<template>
  <div>
    <label v-if="label" :for="inputId" class="block text-sm font-medium text-slate-700 mb-1">
      {{ label }}
    </label>
    <select
      :id="inputId"
      :value="modelValue"
      :required="required"
      :disabled="disabled"
      class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 disabled:bg-slate-50 sm:text-sm"
      @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option v-if="placeholder" value="" disabled :selected="modelValue === '' || modelValue == null">{{ placeholder }}</option>
      <option v-for="opt in options" :key="opt.value" :value="opt.value" :selected="String(opt.value) === String(modelValue ?? '')">
        {{ opt.label }}
      </option>
    </select>
    <p v-if="error" class="mt-1 text-sm text-danger-600">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  modelValue?: string | number
  label?: string
  options: Array<{ value: string | number; label: string }>
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
  id?: string
}>();

defineEmits<{
  "update:modelValue": [value: string]
}>();

// Tie the label to its input even when the page passes no id (screen readers, tap on label).
const autoId = useId();
const inputId = computed(() => props.id || autoId);
</script>
