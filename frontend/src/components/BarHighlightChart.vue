<script setup lang="ts">
import { computed, onMounted, ref } from "vue";

const props = defineProps<{
  labels: string[];
  values: number[];
  unit?: string;
}>();

const ready = ref(false);
const hover = ref<number | null>(null);
onMounted(() => requestAnimationFrame(() => (ready.value = true)));

const max = computed(() => Math.max(...props.values.map((v) => Number(v) || 0), 1));
const peakIdx = computed(() => props.values.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0));
const activeIdx = computed(() => (hover.value ?? peakIdx.value));

function fmt(v: number) {
  return Number(v).toLocaleString("id-ID", { maximumFractionDigits: 1 });
}
</script>

<template>
  <div class="flex h-56 items-end gap-2.5 sm:gap-3.5" @mouseleave="hover = null">
    <div
      v-for="(v, i) in values"
      :key="i"
      class="group relative flex h-full flex-1 cursor-pointer flex-col items-center justify-end"
      @mouseenter="hover = i"
    >
      <span
        class="mb-1.5 font-mono text-[11px] font-bold transition-all duration-300"
        :class="i === activeIdx ? 'translate-y-0 text-[#1E3526] opacity-100' : 'translate-y-1 text-[#3D5B47]/70 opacity-80'"
      >
        {{ fmt(v) }}
      </span>
      <div
        class="bar relative w-full overflow-hidden rounded-t-2xl rounded-b-md transition-all duration-500"
        :class="
          i === activeIdx
            ? 'bg-gradient-to-b from-[#FDE68A]/90 to-[#FBBF24]/35 border-t-[3px] border-[#F59E0B] shadow-[0_14px_28px_-12px_rgba(245,158,11,0.55)]'
            : 'bg-gradient-to-b from-white/95 to-white/45 border-t-[3px] border-[#8FC0A9]/70'
        "
        :style="{
          height: ready ? `${Math.max(8, (Number(v) / max) * 78)}%` : '0%',
          transitionDelay: `${i * 70}ms`,
        }"
      >
        <span class="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/60 to-transparent"></span>
      </div>
      <span
        class="mt-2 text-[11px] font-semibold"
        :class="i === activeIdx ? 'text-[#1E3526]' : 'text-[#3D5B47]/75'"
      >
        {{ labels[i] }}
      </span>
    </div>
  </div>
</template>
