<script setup lang="ts">
import { useUiStore } from "../stores/ui";

withDefaults(
  defineProps<{
    variant?: "fullscreen" | "rim";
  }>(),
  { variant: "fullscreen" }
);

const ui = useUiStore();
</script>

<template>
  <!-- Ambient Golden Cooking Oil Spill Rim along the top bezel of .frame -->
  <div v-if="variant === 'rim'" class="oil-rim-wrap pointer-events-none select-none" aria-hidden="true">
    <svg class="oil-rim-svg" viewBox="0 0 1200 56" preserveAspectRatio="none">
      <defs>
        <linearGradient id="oil-rim-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.96" />
          <stop offset="35%" stop-color="#FFB547" stop-opacity="0.92" />
          <stop offset="80%" stop-color="#F08A1C" stop-opacity="0.88" />
          <stop offset="100%" stop-color="#B45309" stop-opacity="0.85" />
        </linearGradient>
      </defs>
      <!-- Organic viscous golden oil meniscus with slow drip fingers -->
      <path
        d="M0,0 L1200,0 L1200,11 C1165,12 1140,26 1118,26 C1094,26 1082,11 1040,12 C995,12 978,34 955,34 C932,34 920,12 865,11 C810,10 785,24 762,24 C738,24 725,10 660,11 C595,11 572,42 548,42 C522,42 510,12 440,11 C385,10 356,28 332,28 C306,28 294,10 230,11 C172,11 148,32 126,32 C104,32 90,12 36,11 C18,11 8,10 0,10 Z"
        fill="url(#oil-rim-grad)"
      />
      <!-- Glossy specular cream highlight -->
      <path
        d="M115,24 Q126,29 136,23 M322,20 Q332,25 342,19 M537,31 Q548,38 559,30 M945,25 Q955,30 965,24"
        fill="none"
        stroke="#FFFBEB"
        stroke-width="2.2"
        stroke-linecap="round"
        opacity="0.72"
      />
      <!-- Animated falling golden micro-droplets -->
      <circle class="rim-drop d1" cx="126" cy="34" r="3.4" fill="#F59E0B" />
      <circle class="rim-drop d2" cx="548" cy="44" r="4" fill="#FBBF24" />
      <circle class="rim-drop d3" cx="955" cy="36" r="3.2" fill="#F08A1C" />
      <circle class="rim-drop d4" cx="1118" cy="28" r="2.8" fill="#FBBF24" />
    </svg>
  </div>

  <!-- Dramatic Full-Screen Viscous Golden Cooking Oil Pour Cascade -->
  <div
    v-else-if="ui.oilSpillActive"
    :key="ui.oilSpillKey"
    class="oil-pour-stage fixed inset-0 z-[140] pointer-events-none overflow-hidden"
    aria-hidden="true"
  >
    <!-- Back warm amber oil sheet -->
    <svg class="oil-layer-back" viewBox="0 0 1440 960" preserveAspectRatio="none">
      <defs>
        <linearGradient id="oil-pour-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.92" />
          <stop offset="55%" stop-color="#D97706" stop-opacity="0.94" />
          <stop offset="100%" stop-color="#92400E" stop-opacity="0.92" />
        </linearGradient>
      </defs>
      <path
        d="M0,-80 L1440,-80 L1440,560 C1380,690 1310,770 1245,770 C1175,770 1140,585 1065,585 C985,585 955,830 880,830 C800,830 765,610 690,610 C610,610 585,860 505,860 C425,860 390,625 315,625 C235,625 205,795 130,795 C65,795 30,660 0,610 Z"
        fill="url(#oil-pour-back)"
      />
    </svg>

    <!-- Front glossy viscous golden cooking oil curtain + specular shine -->
    <svg class="oil-layer-front" viewBox="0 0 1440 960" preserveAspectRatio="none">
      <defs>
        <linearGradient id="oil-pour-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FEF08A" />
          <stop offset="30%" stop-color="#FBBF24" />
          <stop offset="72%" stop-color="#F08A1C" />
          <stop offset="100%" stop-color="#B45309" />
        </linearGradient>
      </defs>
      <path
        d="M0,-120 L1440,-120 L1440,510 C1390,645 1335,730 1270,730 C1200,730 1175,500 1095,500 C1015,500 990,810 915,810 C840,810 815,520 735,520 C655,520 630,875 550,875 C470,875 445,535 365,535 C285,535 260,765 185,765 C115,765 75,595 0,550 Z"
        fill="url(#oil-pour-front)"
      />
      <!-- Cream-gold glossy meniscus sheen on each tongue -->
      <path
        d="M150,720 Q185,752 218,718 M510,825 Q550,860 590,822 M880,760 Q915,795 950,756 M1235,682 Q1270,715 1305,678"
        fill="none"
        stroke="#FFFBEB"
        stroke-width="7"
        stroke-linecap="round"
        opacity="0.7"
      />
      <!-- Cascading golden oil droplets -->
      <g fill="#FBBF24">
        <path class="pour-drop p1" d="M185,785 C185,785 174,805 174,815 A11,11 0 1,0 196,815 C196,805 185,785 185,785 Z" />
        <path class="pour-drop p2" d="M550,890 C550,890 537,915 537,927 A13,13 0 1,0 563,927 C563,915 550,890 550,890 Z" />
        <path class="pour-drop p3" d="M915,825 C915,825 903,848 903,859 A12,12 0 1,0 927,859 C927,848 915,825 915,825 Z" />
        <path class="pour-drop p4" d="M1270,745 C1270,745 1259,766 1259,776 A11,11 0 1,0 1281,776 C1281,766 1270,745 1270,745 Z" />
        <circle class="pour-drop p5" cx="365" cy="590" r="8" fill="#FEF08A" />
        <circle class="pour-drop p6" cx="735" cy="580" r="9" fill="#F59E0B" />
        <circle class="pour-drop p7" cx="1095" cy="555" r="7.5" fill="#FEF08A" />
        <circle class="pour-drop p8" cx="85" cy="640" r="6.5" fill="#FDE047" />
        <circle class="pour-drop p9" cx="1390" cy="610" r="7" fill="#F59E0B" />
        <circle class="pour-drop p10" cx="635" cy="700" r="6" fill="#FFFBEB" opacity="0.7" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* ---------- Top Frame Oil Rim ---------- */
.oil-rim-wrap {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 52px;
  z-index: 6;
  overflow: hidden;
  border-top-left-radius: inherit;
  border-top-right-radius: inherit;
}
.oil-rim-svg {
  width: 100%;
  height: 100%;
  display: block;
  filter: drop-shadow(0 6px 10px rgba(240, 138, 28, 0.2));
}
.rim-drop {
  animation: oilDropFall 4.8s cubic-bezier(0.55, 0, 0.85, 0.45) infinite;
}
.rim-drop.d1 {
  animation-delay: 0.4s;
}
.rim-drop.d2 {
  animation-delay: 1.9s;
}
.rim-drop.d3 {
  animation-delay: 3.1s;
}
.rim-drop.d4 {
  animation-delay: 4.1s;
}
@keyframes oilDropFall {
  0%, 55% {
    transform: translateY(0) scale(0.8);
    opacity: 0;
  }
  65% {
    transform: translateY(2px) scale(1);
    opacity: 0.95;
  }
  100% {
    transform: translateY(28px) scale(0.55);
    opacity: 0;
  }
}

/* ---------- Fullscreen Viscous Oil Cascade ---------- */
.oil-layer-back,
.oil-layer-front {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 120%;
  will-change: transform, opacity;
}
.oil-layer-back {
  animation: oilPourBack 1.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.oil-layer-front {
  filter: drop-shadow(0 18px 34px rgba(180, 83, 9, 0.38));
  animation: oilPourFront 1.72s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes oilPourBack {
  0% {
    transform: translateY(-102%);
    opacity: 0.98;
  }
  26% {
    transform: translateY(-4%);
    opacity: 1;
  }
  58% {
    transform: translateY(10%);
    opacity: 0.95;
  }
  100% {
    transform: translateY(108%);
    opacity: 0;
  }
}

@keyframes oilPourFront {
  0% {
    transform: translateY(-106%);
    opacity: 1;
  }
  28% {
    transform: translateY(-2%);
    opacity: 1;
  }
  56% {
    transform: translateY(6%);
    opacity: 0.98;
  }
  100% {
    transform: translateY(112%);
    opacity: 0;
  }
}

.pour-drop {
  animation: cascadeDrop 1.5s ease-in forwards;
}
.pour-drop.p2 {
  animation-delay: 80ms;
}
.pour-drop.p3 {
  animation-delay: 140ms;
}
.pour-drop.p4 {
  animation-delay: 60ms;
}
.pour-drop.p5 {
  animation-delay: 190ms;
}
.pour-drop.p6 {
  animation-delay: 230ms;
}
.pour-drop.p7 {
  animation-delay: 170ms;
}
.pour-drop.p8 {
  animation-delay: 120ms;
}
.pour-drop.p9 {
  animation-delay: 210ms;
}
.pour-drop.p10 {
  animation-delay: 150ms;
}
@keyframes cascadeDrop {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  25% {
    opacity: 0.95;
  }
  100% {
    transform: translateY(120px);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rim-drop,
  .oil-layer-back,
  .oil-layer-front,
  .pour-drop {
    animation: none !important;
  }
  .oil-pour-stage {
    opacity: 0.2;
    transition: opacity 0.3s ease;
  }
}
</style>
