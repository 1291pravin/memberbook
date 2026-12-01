<template>
  <div class="space-y-4">
    <label class="block">
      <span class="text-sm font-semibold text-slate-700">Form title</span>
      <input v-model="title" type="text" maxlength="50" :placeholder="hindi ? 'Membership Form / सदस्यता फॉर्म' : 'Membership Form'" :class="inputClass">
      <span class="mt-1 block text-sm text-slate-600">For example "Admission Form" or "Registration Form".</span>
    </label>

    <div>
      <span class="text-sm font-semibold text-slate-700">Fields to ask</span>
      <p class="text-sm text-slate-600">Name and mobile are always asked.</p>
      <div class="mt-2 flex flex-wrap gap-2">
        <button
          v-for="f in OPTIONAL_FIELDS"
          :key="f.key"
          type="button"
          :aria-pressed="!hidden.includes(f.key)"
          class="rounded-full border px-3 py-1.5 text-sm font-semibold"
          :class="hidden.includes(f.key) ? 'border-slate-300 bg-white text-slate-600 line-through' : 'border-primary-600 bg-primary-50 text-primary-800'"
          @click="toggle(f.key)"
        >
          {{ f.label }}
        </button>
      </div>
    </div>

    <div>
      <span class="text-sm font-semibold text-slate-700">Your own questions</span>
      <p class="text-sm text-slate-600">Up to {{ MAX_QUESTIONS }}. For example "Batch time", "How did you hear about us?" or "Personal training?".</p>
      <div v-for="(q, i) in questions" :key="i" class="mt-3 space-y-2 rounded-xl border border-slate-200 p-3">
        <div class="flex items-center gap-2">
          <input v-model="q.label" type="text" maxlength="80" placeholder="Question" aria-label="Question" :class="[inputClass, 'mt-0 min-w-0 flex-1']">
          <button type="button" class="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Remove question" @click="questions.splice(i, 1)">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="t in types"
            :key="t.value"
            type="button"
            :aria-pressed="q.type === t.value"
            class="rounded-full border px-3 py-1 text-sm font-semibold"
            :class="q.type === t.value ? 'border-primary-600 bg-primary-600 text-white' : 'border-slate-300 bg-white text-slate-700'"
            @click="q.type = t.value"
          >
            {{ t.label }}
          </button>
        </div>
        <input v-if="q.type === 'choice'" v-model="q.options" type="text" maxlength="200" placeholder="Choices, with commas: Morning, Evening" aria-label="Choices" :class="[inputClass, 'mt-0']">
      </div>
      <button v-if="questions.length < MAX_QUESTIONS" type="button" class="mt-2 text-sm font-semibold text-primary-700 hover:underline" @click="questions.push({ label: '', type: 'text', options: '' })">
        + Add a question
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CustomQuestion, OptionalField } from "~~/shared/utils/membership-form";
import { MAX_QUESTIONS, OPTIONAL_FIELDS } from "~~/shared/utils/membership-form";

defineProps<{ hindi?: boolean }>();
const title = defineModel<string>("title", { required: true });
const hidden = defineModel<OptionalField[]>("hidden", { required: true });
const questions = defineModel<CustomQuestion[]>("questions", { required: true });

const types: { value: CustomQuestion["type"]; label: string }[] = [
  { value: "text", label: "Write answer" },
  { value: "yesno", label: "Yes / No" },
  { value: "choice", label: "Pick one" },
];
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder-slate-500 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20";

function toggle(key: OptionalField) {
  hidden.value = hidden.value.includes(key) ? hidden.value.filter(k => k !== key) : [...hidden.value, key];
}
</script>
