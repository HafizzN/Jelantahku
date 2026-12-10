<script setup lang="ts">
// Decorative golden oil rim along the top edge of the app frame.
</script>

<template>
  <!-- Ambient Golden Cooking Oil Spill Rim along the top bezel of .frame -->
  <div class="oil-rim-wrap pointer-events-none select-none" aria-hidden="true">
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

@media (prefers-reduced-motion: reduce) {
  .rim-drop {
    animation: none !important;
  }
}
</style>
