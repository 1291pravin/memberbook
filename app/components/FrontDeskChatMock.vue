<template>
  <!-- A phone showing a WhatsApp-style chat with a business's AI front desk (demo page and creative). -->
  <div class="mx-auto w-full max-w-[340px] rounded-[2.2rem] bg-slate-900 p-2.5 shadow-2xl ring-1 ring-black/10">
    <div class="overflow-hidden rounded-[1.8rem] bg-[#EFEAE2]">
      <div class="flex items-center gap-3 bg-[#075E54] px-4 pb-3 pt-4 text-white">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-sm font-bold">{{ initials }}</div>
        <div class="min-w-0">
          <p class="truncate text-[15px] font-semibold leading-tight">{{ businessName }}</p>
          <p class="text-xs opacity-90">AI assistant · replies instantly</p>
        </div>
      </div>
      <div class="space-y-2 px-3 py-4" :style="{ minHeight: minHeight }">
        <template v-for="(s, i) in samples" :key="i">
          <div class="flex justify-end">
            <p class="max-w-[82%] whitespace-pre-line rounded-lg rounded-tr-none bg-[#D9FDD3] px-3 py-2 text-[13.5px] leading-snug text-slate-800 shadow-sm">{{ s.q }}</p>
          </div>
          <div class="flex justify-start">
            <p class="max-w-[86%] whitespace-pre-line rounded-lg rounded-tl-none bg-white px-3 py-2 text-[13.5px] leading-snug text-slate-800 shadow-sm">{{ s.a }}</p>
          </div>
        </template>
      </div>
      <div class="flex items-center gap-2 bg-[#F0F0F0] px-3 py-2.5">
        <div class="flex-1 rounded-full bg-white px-4 py-2 text-xs text-slate-500">Type a message</div>
        <div class="flex h-8 w-8 items-center justify-center rounded-full bg-[#00A884] text-white" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z" /></svg>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  businessName: string;
  samples: { q: string; a: string }[];
  minHeight?: string;
}>(), { minHeight: "auto" });

const initials = computed(() => props.businessName.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join(""));
</script>
