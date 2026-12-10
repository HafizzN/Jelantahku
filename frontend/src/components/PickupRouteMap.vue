<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    zoneName?: string;
    liters?: number;
    address?: string;
  }>(),
  { zoneName: "Kota Padang", liters: 0, address: "" }
);

/** Road the truck follows: depot (bottom-left) -> donor's house (top-right). */
const ROUTE =
  "M92,214 C140,214 150,186 196,182 C240,178 250,150 286,146 C322,142 330,108 360,98 C384,90 398,80 414,74";

const DUR = "9s";
const reducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const litersLabel = computed(() =>
  props.liters > 0 ? `+${props.liters.toLocaleString("id-ID", { maximumFractionDigits: 1 })} L` : "Jemput"
);
const addressLabel = computed(() => {
  const a = props.address.trim();
  if (!a) return "Lokasi Anda";
  return a.length > 22 ? `${a.slice(0, 21)}…` : a;
});
</script>

<template>
  <figure class="route-map" aria-label="Ilustrasi rute truk jelantah menuju alamat penjemputan">
    <svg viewBox="0 0 480 260" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="rm-oil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000" />
          <stop offset="45%" stop-color="#2E1A00" />
          <stop offset="75%" stop-color="#F29F05" />
          <stop offset="100%" stop-color="#FFD60A" />
        </linearGradient>
        <linearGradient id="rm-sea" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#5DB7CF" />
          <stop offset="100%" stop-color="#9ED6E3" />
        </linearGradient>
        <pattern id="rm-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" class="grid-line" stroke-width="1" />
        </pattern>
      </defs>

      <!-- land + faint grid -->
      <rect class="land" width="480" height="260" />
      <rect width="480" height="260" fill="url(#rm-grid)" />

      <!-- sea on the west coast with drifting waves -->
      <path d="M0,0 H58 C70,40 46,80 62,120 C78,160 50,200 66,260 H0 Z" fill="url(#rm-sea)" />
      <g class="waves" stroke="#E6F6FA" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.8">
        <path d="M10,40 q6,-4 12,0 t12,0" />
        <path d="M6,110 q6,-4 12,0 t12,0" />
        <path d="M14,180 q6,-4 12,0 t12,0" />
      </g>

      <!-- river into the sea -->
      <path class="river" d="M480,28 C420,40 400,20 340,36 C280,52 250,40 210,70 C170,100 120,96 60,112" />

      <!-- parks -->
      <path class="park" d="M300,190 c20,-14 52,-10 62,8 c8,16 -8,34 -34,34 c-26,0 -46,-26 -28,-42 z" />
      <path class="park" d="M128,40 c14,-10 40,-8 46,6 c6,14 -10,26 -28,24 c-18,-2 -30,-20 -18,-30 z" />

      <!-- city blocks -->
      <g class="block">
        <rect x="96" y="128" width="44" height="30" rx="6" />
        <rect x="150" y="122" width="36" height="40" rx="6" />
        <rect x="214" y="196" width="50" height="36" rx="6" />
        <rect x="380" y="130" width="60" height="36" rx="6" />
        <rect x="392" y="182" width="46" height="44" rx="6" />
        <rect x="236" y="92" width="34" height="30" rx="6" />
        <rect x="300" y="52" width="40" height="28" rx="6" />
        <rect x="420" y="96" width="40" height="22" rx="6" />
      </g>

      <!-- side streets -->
      <g class="street">
        <path d="M60,170 H470" />
        <path d="M200,0 V260" />
        <path d="M350,120 V260" />
        <path d="M80,60 C160,60 260,124 470,124" />
      </g>

      <!-- route: casing, base road, flowing oil-dash -->
      <path class="route-casing" :d="ROUTE" />
      <path class="route-road" :d="ROUTE" />
      <path class="route-flow" :d="ROUTE" />

      <!-- depot (start) -->
      <g transform="translate(92 214)">
        <rect x="-17" y="-17" width="34" height="34" rx="9" class="depot" />
        <path d="M-9,7 V-3 L-3,-7 V-3 L3,-7 V-3 L9,-7 V7 Z" fill="#FFD60A" />
        <text y="30" text-anchor="middle" class="tag">DEPO</text>
      </g>

      <!-- house pin (destination) with pulse -->
      <g transform="translate(414 74)">
        <circle r="10" class="pulse">
          <animate v-if="!reducedMotion" attributeName="r" values="10;26" dur="1.8s" repeatCount="indefinite" />
          <animate v-if="!reducedMotion" attributeName="opacity" values="0.55;0" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <path d="M0,4 C-12,-8 -14,-14 -14,-20 A14,14 0 1,1 14,-20 C14,-14 12,-8 0,4 Z" class="pin" />
        <path d="M-6,-17 L0,-23 L6,-17 V-12 H-6 Z" fill="#fff" />
        <g class="pickup-chip" opacity="0">
          <rect x="-30" y="-58" width="60" height="22" rx="11" fill="#000" stroke="#FFC400" stroke-width="1.5" />
          <text y="-43" text-anchor="middle" class="chip-text">{{ litersLabel }}</text>
          <animate
            v-if="!reducedMotion"
            attributeName="opacity"
            :dur="DUR"
            repeatCount="indefinite"
            keyTimes="0;0.7;0.76;0.94;1"
            values="0;0;1;1;0"
          />
        </g>
      </g>

      <!-- oil tanker truck driving the route -->
      <g class="truck">
        <animateMotion
          v-if="!reducedMotion"
          :dur="DUR"
          repeatCount="indefinite"
          rotate="auto"
          keyPoints="0;0.9;0.9"
          keyTimes="0;0.72;1"
          calcMode="spline"
          keySplines="0.42 0 0.3 1; 0 0 1 1"
          :path="ROUTE"
        />
        <animate
          v-if="!reducedMotion"
          attributeName="opacity"
          :dur="DUR"
          repeatCount="indefinite"
          keyTimes="0;0.04;0.9;0.97;1"
          values="0;1;1;0;0"
        />
        <g :transform="reducedMotion ? 'translate(92 214)' : undefined">
          <g transform="scale(1.7) translate(-22 -15)">
            <!-- exhaust puffs -->
            <g v-if="!reducedMotion" class="exhaust">
              <circle cx="-2" cy="17" r="2.5"><animate attributeName="cx" values="-2;-16" dur="0.9s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.6;0" dur="0.9s" repeatCount="indefinite" /><animate attributeName="r" values="2;5" dur="0.9s" repeatCount="indefinite" /></circle>
              <circle cx="-2" cy="17" r="2.5"><animate attributeName="cx" values="-2;-16" dur="0.9s" begin="0.45s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.6;0" dur="0.9s" begin="0.45s" repeatCount="indefinite" /><animate attributeName="r" values="2;5" dur="0.9s" begin="0.45s" repeatCount="indefinite" /></circle>
            </g>
            <!-- chassis -->
            <rect x="0" y="16" width="44" height="5" rx="2" fill="#0B1F1C" />
            <!-- oil tank -->
            <rect x="1" y="3" width="29" height="14" rx="7" fill="url(#rm-oil)" stroke="#000" stroke-width="1.2" />
            <rect x="5" y="5" width="20" height="2.4" rx="1.2" fill="#fff" opacity="0.35" />
            <rect x="12" y="1" width="6" height="3" rx="1" fill="#000" />
            <!-- cab -->
            <path d="M31,17 V7 Q31,4 34,4 H38 Q40,4 41.5,6.5 L44,11 V17 Z" class="cab" />
            <path d="M35,6.5 H38.5 L40.8,10.5 H35 Z" fill="#CFF3EE" />
            <!-- wheels -->
            <g v-for="wx in [8, 22, 37]" :key="wx" :transform="`translate(${wx} 21)`">
              <circle r="4.2" fill="#000" />
              <g>
                <circle r="1.6" fill="#FFC400" />
                <rect x="-0.6" y="-3.6" width="1.2" height="2" fill="#FFC400" />
                <animateTransform v-if="!reducedMotion" attributeName="transform" type="rotate" from="0" to="360" dur="0.5s" repeatCount="indefinite" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>

    <figcaption>
      <span class="chip zone"><i></i>{{ zoneName }}</span>
      <span class="chip eta">Truk jelantah → {{ addressLabel }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.route-map {
  position: relative;
  margin: 4px 0 0;
  border-radius: 22px;
  overflow: hidden;
  border: 1px solid var(--jk-line);
  box-shadow: 0 10px 28px -18px rgba(11, 31, 28, 0.35);
}
.route-map svg {
  display: block;
  width: 100%;
  height: auto;
}

.land {
  fill: #e9f0e4;
}
.grid-line {
  stroke: rgba(11, 31, 28, 0.05);
}
.river {
  fill: none;
  stroke: #9ed6e3;
  stroke-width: 9;
  stroke-linecap: round;
}
.park {
  fill: #cde4c1;
}
.block rect {
  fill: #f8faf5;
  stroke: rgba(11, 31, 28, 0.06);
}
.street path {
  fill: none;
  stroke: #fff;
  stroke-width: 6;
  stroke-linecap: round;
}
.route-casing {
  fill: none;
  stroke: #000;
  stroke-width: 13;
  stroke-linecap: round;
  opacity: 0.85;
}
.route-road {
  fill: none;
  stroke: #2b2b2b;
  stroke-width: 9;
  stroke-linecap: round;
}
.route-flow {
  fill: none;
  stroke: #ffc400;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-dasharray: 8 10;
  animation: routeFlow 0.9s linear infinite;
}
@keyframes routeFlow {
  to {
    stroke-dashoffset: -18;
  }
}
.waves {
  animation: waveDrift 4s ease-in-out infinite alternate;
}
@keyframes waveDrift {
  to {
    transform: translateX(6px);
  }
}

.depot {
  fill: #000;
  stroke: #ffc400;
  stroke-width: 2;
}
.pin {
  fill: #0f766e;
  stroke: #fff;
  stroke-width: 2;
}
.pulse {
  fill: #ffc400;
  opacity: 0.5;
}
.cab {
  fill: #0f766e;
  stroke: #0b1f1c;
  stroke-width: 1;
}
.exhaust circle {
  fill: #9ca3af;
}
.tag {
  font: 800 8px "JetBrains Mono", monospace;
  letter-spacing: 0.12em;
  fill: #0b1f1c;
}
.chip-text {
  font: 800 11px "JetBrains Mono", monospace;
  fill: #ffd60a;
}

figcaption {
  position: absolute;
  inset: 10px 10px auto 10px;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 60%;
  padding: 5px 11px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.chip.zone {
  background: #000;
  color: #ffd60a;
  border: 1px solid #ffc400;
}
.chip.zone i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ffc400;
  box-shadow: 0 0 0 3px rgba(255, 196, 0, 0.3);
}
.chip.eta {
  background: rgba(255, 255, 255, 0.92);
  color: #0b1f1c;
  border: 1px solid rgba(11, 31, 28, 0.1);
}

@media (prefers-reduced-motion: reduce) {
  .route-flow,
  .waves {
    animation: none;
  }
}
</style>

<style>
/* dark theme (unscoped: Vue drops selectors after :global()) */
.dark .route-map .land {
  fill: #12241f;
}
.dark .route-map .grid-line {
  stroke: rgba(255, 255, 255, 0.04);
}
.dark .route-map .park {
  fill: #1d3a2f;
}
.dark .route-map .block rect {
  fill: #1a2f29;
  stroke: rgba(255, 255, 255, 0.05);
}
.dark .route-map .street path {
  stroke: #26403a;
}
.dark .route-map .river {
  stroke: #2a6f80;
}
.dark .route-map .tag {
  fill: #f3f5ef;
}
.dark .route-map .chip.eta {
  background: rgba(11, 31, 28, 0.9);
  color: #f3f5ef;
  border-color: rgba(255, 255, 255, 0.12);
}
</style>
