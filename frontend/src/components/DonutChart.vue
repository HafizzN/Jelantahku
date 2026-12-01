<script setup lang="ts">
import { computed, ref } from "vue";

export interface DonutItem {
  label: string;
  value: number;
  color: string;
  unit?: string;
}

const props = defineProps<{
  items: DonutItem[];
}>();

const activeIdx = ref<number | null>(null);
const radius = 58;
const circumference = 2 * Math.PI * radius;

const total = computed(() => props.items.reduce((s, item) => s + Number(item.value || 0), 0));

const segments = computed(() => {
  const sum = total.value || 1;
  let cumulative = 0;
  return props.items.map((item) => {
    const val = Number(item.value || 0);
    const ratio = total.value > 0 ? val / sum : 1 / Math.max(props.items.length, 1);
    const dash = ratio * circumference;
    const offset = -cumulative * circumference;
    cumulative += ratio;
    return {
      ...item,
      pct: total.value > 0 ? Math.round((val / sum) * 100) : 0,
      dash: `${Math.max(dash - 3, 0)} ${circumference}`,
      offset,
    };
  });
});

const centerInfo = computed(() => {
  if (activeIdx.value !== null && segments.value[activeIdx.value]) {
    const s = segments.value[activeIdx.value];
    return { main: `${s.pct}%`, sub: s.label };
  }
  return { main: String(total.value), sub: "Total" };
});
</script>

<template>
  <div class="flex flex-col items-center gap-5 sm:flex-row">
    <div class="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 150 150" class="h-full w-full -rotate-90">
        <circle cx="75" cy="75" :r="radius" fill="none" stroke="#FEF3C7" stroke-width="16" />
        <circle
          v-for="(seg, idx) in segments"
          :key="seg.label"
          cx="75"
          cy="75"
          :r="radius"
          fill="none"
          :stroke="seg.color"
          :stroke-width="activeIdx === idx ? 20 : 16"
          :stroke-dasharray="seg.dash"
          :stroke-dashoffset="seg.offset"
          stroke-linecap="round"
          class="cursor-pointer transition-all duration-500"
          @mouseenter="activeIdx = idx"
          @mouseleave="activeIdx = null"
        />
      </svg>
      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span class="text-2xl font-extrabold text-[#133C2D] tabular-nums">{{ centerInfo.main }}</span>
        <span class="max-w-[90px] truncate text-[11px] font-semibold text-slate-500">{{ centerInfo.sub }}</span>
      </div>
    </div>

    <div class="flex-1 space-y-2 w-full">
      <div
        v-for="(seg, idx) in segments"
        :key="seg.label"
        class="flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs transition-all cursor-pointer"
        :class="
          activeIdx === idx
            ? 'border-[#E59A24] bg-[#FAF9F6] shadow-sm'
            : 'border-slate-100 bg-[#FAF9F6] hover:bg-[#FEF3C7]/45'
        "
        @mouseenter="activeIdx = idx"
        @mouseleave="activeIdx = null"
      >
        <div class="flex items-center gap-2.5">
          <span class="h-2.5 w-2.5 rounded-full shrink-0" :style="{ backgroundColor: seg.color }"></span>
          <span class="font-semibold text-[#133C2D]">{{ seg.label }}</span>
        </div>
        <div class="flex items-center gap-2 font-mono">
          <span class="font-bold text-[#133C2D]">{{ seg.value }} {{ seg.unit || "" }}</span>
          <span class="text-slate-500">({{ seg.pct }}%)</span>
        </div>
      </div>
    </div>
  </div>
</template>
