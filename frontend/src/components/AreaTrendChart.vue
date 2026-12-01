<script setup lang="ts">
import { computed, ref } from "vue";

const props = withDefaults(
  defineProps<{
    labels: string[];
    primary: number[];
    primaryLabel: string;
    secondary?: number[];
    secondaryLabel?: string;
    unit?: string;
    accentColor?: string;
  }>(),
  {
    unit: "",
    accentColor: "#133C2D",
  }
);

const hoveredIndex = ref<number | null>(null);
const uid = `area-${Math.random().toString(36).slice(2, 8)}`;

const width = 640;
const height = 240;
const padX = 38;
const padY = 24;

const maxVal = computed(() => {
  const all = [...props.primary, ...(props.secondary || [])];
  const m = Math.max(...all, 1);
  return m * 1.15;
});

function mapPoints(values: number[]) {
  const count = Math.max(values.length - 1, 1);
  return values.map((v, i) => ({
    x: padX + (i / count) * (width - padX * 2),
    y: height - padY - (v / maxVal.value) * (height - padY * 2),
    v,
  }));
}

function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

const primaryPts = computed(() => mapPoints(props.primary));
const secondaryPts = computed(() => (props.secondary ? mapPoints(props.secondary) : []));
const primaryLine = computed(() => smoothPath(primaryPts.value));
const primaryArea = computed(() => {
  if (!primaryPts.value.length) return "";
  const first = primaryPts.value[0];
  const last = primaryPts.value[primaryPts.value.length - 1];
  return `${primaryLine.value} L ${last.x.toFixed(1)} ${height - padY} L ${first.x.toFixed(1)} ${height - padY} Z`;
});
const secondaryLine = computed(() => smoothPath(secondaryPts.value));

const gridLines = computed(() => {
  return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    y: height - padY - ratio * (height - padY * 2),
    label: Math.round(ratio * maxVal.value).toLocaleString("id-ID"),
  }));
});
</script>

<template>
  <div class="relative w-full">
    <div class="mb-3 flex flex-wrap items-center gap-4 text-xs">
      <div class="flex items-center gap-2 font-semibold text-[#133C2D]">
        <span class="h-2.5 w-2.5 rounded-full" :style="{ backgroundColor: accentColor }"></span>
        <span>{{ primaryLabel }}</span>
      </div>
      <div v-if="secondary && secondaryLabel" class="flex items-center gap-2 font-medium text-slate-500">
        <span class="h-2.5 w-2.5 rounded-full bg-[#E59A24]"></span>
        <span>{{ secondaryLabel }}</span>
      </div>
    </div>

    <div class="relative">
      <svg :viewBox="`0 0 ${width} ${height}`" class="h-60 w-full overflow-visible">
        <defs>
          <linearGradient :id="uid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" :stop-color="accentColor" stop-opacity="0.24" />
            <stop offset="100%" :stop-color="accentColor" stop-opacity="0.01" />
          </linearGradient>
        </defs>

        <g v-for="(g, idx) in gridLines" :key="idx">
          <line
            :x1="padX"
            :x2="width - padX"
            :y1="g.y"
            :y2="g.y"
            stroke="rgba(14,15,12,0.08)"
            stroke-dasharray="4 4"
          />
          <text :x="padX - 8" :y="g.y + 4" text-anchor="end" class="fill-slate-400 text-[10px] font-mono">
            {{ g.label }}
          </text>
        </g>

        <path :d="primaryArea" :fill="`url(#${uid})`" class="transition-all duration-700" />
        <path :d="primaryLine" fill="none" :stroke="accentColor" stroke-width="3" stroke-linecap="round" class="transition-all duration-700" />
        <path v-if="secondaryLine" :d="secondaryLine" fill="none" stroke="#E59A24" stroke-width="2.2" stroke-dasharray="6 5" stroke-linecap="round" />

        <g v-for="(pt, i) in primaryPts" :key="i">
          <line
            v-if="hoveredIndex === i"
            :x1="pt.x"
            :x2="pt.x"
            :y1="padY"
            :y2="height - padY"
            stroke="rgba(18,56,2,0.18)"
            stroke-width="1.5"
          />
          <circle
            :cx="pt.x"
            :cy="pt.y"
            :r="hoveredIndex === i ? 6.5 : 4"
            :fill="accentColor"
            stroke="#ffffff"
            stroke-width="2.5"
            class="cursor-pointer transition-all duration-200"
            @mouseenter="hoveredIndex = i"
            @mouseleave="hoveredIndex = null"
          />
          <circle
            v-if="secondaryPts[i]"
            :cx="secondaryPts[i].x"
            :cy="secondaryPts[i].y"
            :r="hoveredIndex === i ? 5 : 3"
            fill="#E59A24"
            stroke="#133C2D"
            stroke-width="1.5"
          />
          <rect
            :x="pt.x - 28"
            :y="padY"
            width="56"
            :height="height - padY * 2"
            fill="transparent"
            class="cursor-pointer"
            @mouseenter="hoveredIndex = i"
            @mouseleave="hoveredIndex = null"
          />
          <text
            :x="pt.x"
            :y="height - 4"
            text-anchor="middle"
            :class="hoveredIndex === i ? 'fill-[#133C2D] font-extrabold' : 'fill-slate-500 font-medium'"
            class="text-[11px] transition-colors"
          >
            {{ labels[i] }}
          </text>
        </g>
      </svg>

      <transition name="page">
        <div
          v-if="hoveredIndex !== null && primaryPts[hoveredIndex]"
          class="pointer-events-none absolute top-2 right-2 rounded-2xl border border-[#133C2D]/15 bg-[#133C2D] px-3.5 py-2.5 text-xs text-white shadow-xl"
        >
          <div class="mb-1 font-bold text-[#E59A24]">{{ labels[hoveredIndex] }}</div>
          <div class="flex items-center justify-between gap-4">
            <span class="text-white/80">{{ primaryLabel }}:</span>
            <span class="font-mono font-bold">{{ primary[hoveredIndex] }} {{ unit }}</span>
          </div>
          <div
            v-if="secondary && secondary[hoveredIndex] !== undefined"
            class="mt-0.5 flex items-center justify-between gap-4 text-[#FEF3C7]"
          >
            <span>{{ secondaryLabel }}:</span>
            <span class="font-mono font-bold">{{ secondary[hoveredIndex] }} {{ unit }}</span>
          </div>
        </div>
      </transition>
    </div>
  </div>
</template>
