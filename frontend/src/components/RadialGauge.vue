<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";

const props = defineProps<{
  label: string;
  value: number;
  max: number;
  unit: string;
  description: string;
  color: string;
}>();

const radius = 38;
const circumference = 2 * Math.PI * radius;
const animatedPct = ref(0);

const targetPct = computed(() => Math.min(100, Math.max(0, (props.value / Math.max(props.max, 1)) * 100)));

onMounted(() => {
  setTimeout(() => {
    animatedPct.value = targetPct.value;
  }, 120);
});

watch(targetPct, (v) => {
  animatedPct.value = v;
});

const dashOffset = computed(() => circumference - (animatedPct.value / 100) * circumference);
</script>

<template>
  <div class="wise-card wise-card-hover flex items-center gap-4 rounded-[28px] p-5">
    <div class="relative h-22 w-22 shrink-0">
      <svg viewBox="0 0 96 96" class="h-full w-full -rotate-90">
        <circle cx="48" cy="48" :r="radius" fill="none" stroke="#C8D5B9" stroke-width="8" />
        <circle
          cx="48"
          cy="48"
          :r="radius"
          fill="none"
          :stroke="color"
          stroke-width="8"
          stroke-linecap="round"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="dashOffset"
          class="transition-all duration-1000 ease-out"
        />
      </svg>
      <div class="absolute inset-0 flex flex-col items-center justify-center">
        <span class="text-sm font-extrabold text-[#1E3526] tabular-nums">
          {{ value }}{{ unit === "%" ? "%" : "" }}
        </span>
        <span v-if="unit !== '%'" class="text-[10px] font-semibold text-slate-500">{{ unit }}</span>
      </div>
    </div>
    <div class="min-w-0">
      <div class="text-sm font-extrabold text-[#1E3526]">{{ label }}</div>
      <p class="mt-0.5 text-xs text-slate-500 leading-relaxed">{{ description }}</p>
    </div>
  </div>
</template>
