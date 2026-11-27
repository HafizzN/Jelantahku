<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    data: number[];
    color?: string;
    height?: number;
  }>(),
  {
    color: "#10b981",
    height: 36,
  }
);

const uid = `sp-${Math.random().toString(36).slice(2, 8)}`;

const points = computed(() => {
  const vals = props.data.length > 1 ? props.data : [0, 1];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const w = 120;
  const h = props.height;
  return vals.map((v, i) => ({
    x: (i / (vals.length - 1)) * (w - 8) + 4,
    y: h - 5 - ((v - min) / range) * (h - 10),
  }));
});

const linePath = computed(() => {
  const pts = points.value;
  if (!pts.length) return "";
  return pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
});

const areaPath = computed(() => {
  const pts = points.value;
  if (!pts.length) return "";
  const last = pts[pts.length - 1];
  const first = pts[0];
  return `${linePath.value} L ${last.x.toFixed(1)} ${props.height} L ${first.x.toFixed(1)} ${props.height} Z`;
});

const lastPt = computed(() => points.value[points.value.length - 1] || { x: 0, y: 0 });
</script>

<template>
  <svg :viewBox="`0 0 120 ${height}`" class="w-28 overflow-visible" :style="{ height: `${height}px` }">
    <defs>
      <linearGradient :id="uid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" :stop-color="color" stop-opacity="0.38" />
        <stop offset="100%" :stop-color="color" stop-opacity="0" />
      </linearGradient>
    </defs>
    <path :d="areaPath" :fill="`url(#${uid})`" />
    <path
      :d="linePath"
      fill="none"
      :stroke="color"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle :cx="lastPt.x" :cy="lastPt.y" r="3.2" :fill="color" />
  </svg>
</template>
