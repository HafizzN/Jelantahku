<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    liters: number;
    maxLiters?: number;
    label?: string;
  }>(),
  {
    maxLiters: 100,
    label: "Tangki Minyak",
  }
);

const uid = `oil-vessel-${Math.random().toString(36).slice(2, 8)}`;

// Clamp percentage between 12% and 93% so golden oil meniscus wave is always visible
const fillPct = computed(() => {
  const raw = (props.liters / Math.max(props.maxLiters, 1)) * 100;
  return Math.min(93, Math.max(12, raw));
});

// Y coordinate in 0..220 viewBox
const fluidTopY = computed(() => 220 - (fillPct.value / 100) * 196 - 10);
</script>

<template>
  <div class="relative flex flex-col items-center select-none">
    <div
      class="relative h-52 w-36 overflow-hidden rounded-[36px] border-2 border-[#FDE68A]/55 bg-[#15281C]/75 shadow-[inset_0_4px_26px_rgba(0,0,0,0.38),0_18px_36px_-12px_rgba(20,38,26,0.55)] backdrop-blur-md"
    >
      <!-- Top Oil Droplet Nozzle Emblem -->
      <div class="pointer-events-none absolute top-2.5 left-1/2 z-20 -translate-x-1/2">
        <span class="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#F59E0B]/25 ring-1 ring-[#FDE047]/50">
          <svg viewBox="0 0 20 20" class="h-3 w-3 fill-[#FBBF24]" aria-hidden="true">
            <path d="M10 2.2C10 2.2 4.5 8.6 4.5 12.6C4.5 15.64 6.96 18.1 10 18.1C13.04 18.1 15.5 15.64 15.5 12.6C15.5 8.6 10 2.2 10 2.2Z" />
          </svg>
        </span>
      </div>

      <!-- Glass Specular Highlight Glare -->
      <div
        class="pointer-events-none absolute top-4 bottom-4 left-3 z-20 w-2.5 rounded-full bg-gradient-to-b from-white/45 via-[#FEF08A]/20 to-transparent"
      ></div>

      <!-- Etched Calibration Ticks -->
      <div
        class="pointer-events-none absolute top-5 right-3 bottom-4 z-20 flex flex-col justify-between text-[9px] font-mono font-semibold text-[#FAF3DD]/75"
      >
        <span>100L —</span>
        <span>75L ·</span>
        <span>50L —</span>
        <span>25L ·</span>
        <span>0L —</span>
      </div>

      <!-- Sloshing Golden Cooking-Oil Dual-Wave SVG -->
      <svg viewBox="0 0 140 220" preserveAspectRatio="none" class="h-full w-full">
        <defs>
          <!-- Rich Golden-Amber Oil Front Gradient -->
          <linearGradient :id="`${uid}-oil-front`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FDE047" />
            <stop offset="22%" stop-color="#FBBF24" />
            <stop offset="65%" stop-color="#D97706" />
            <stop offset="100%" stop-color="#92400E" />
          </linearGradient>
          <!-- Sunlit Honey-Amber Oil Back Wave -->
          <linearGradient :id="`${uid}-oil-back`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.88" />
            <stop offset="50%" stop-color="#F59E0B" stop-opacity="0.85" />
            <stop offset="100%" stop-color="#B45309" stop-opacity="0.95" />
          </linearGradient>
        </defs>

        <!-- Smooth Vertical Level Group -->
        <g
          class="transition-transform duration-500 ease-out"
          :style="{ transform: `translateY(${fluidTopY}px)` }"
        >
          <!-- Back Golden Oil Wave -->
          <path
            class="wave-back"
            d="M 0 10 Q 35 21, 70 10 T 140 10 T 210 10 T 280 10 L 280 260 L 0 260 Z"
            :fill="`url(#${uid}-oil-back)`"
          />
          <!-- Front Viscous Cooking-Oil Wave -->
          <path
            class="wave-front"
            d="M 0 12 Q 35 1, 70 12 T 140 12 T 210 12 T 280 12 L 280 260 L 0 260 Z"
            :fill="`url(#${uid}-oil-front)`"
          />
          <!-- Shimmering Oil Surface Meniscus Highlight -->
          <path
            class="wave-front"
            d="M 0 12 Q 35 1, 70 12 T 140 12 T 210 12 T 280 12"
            fill="none"
            stroke="#FEF9C3"
            stroke-width="2"
            stroke-opacity="0.75"
          />
        </g>

        <!-- Rising Golden Oil Micro-Bubbles -->
        <circle cx="38" cy="200" r="3" fill="#FEF9C3" fill-opacity="0.55" class="bubble b-1" />
        <circle cx="68" cy="210" r="4.2" fill="#FDE047" fill-opacity="0.45" class="bubble b-2" />
        <circle cx="96" cy="205" r="2.6" fill="#FEF08A" fill-opacity="0.6" class="bubble b-3" />
        <circle cx="54" cy="215" r="3.4" fill="#FEF9C3" fill-opacity="0.5" class="bubble b-4" />
      </svg>

      <!-- Center Readout Badge -->
      <div class="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex flex-col items-center">
        <span
          class="rounded-full border border-[#FDE047]/60 bg-[#16291D]/88 px-3.5 py-0.5 font-mono text-xs font-extrabold text-[#FDE047] shadow-md backdrop-blur-xs"
        >
          {{ liters }} L
        </span>
      </div>
    </div>
    <span class="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#FDE68A]">
      {{ label }}
    </span>
  </div>
</template>

<style scoped>
@keyframes waveSlideFront {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-140px);
  }
}

@keyframes waveSlideBack {
  0% {
    transform: translateX(-140px);
  }
  100% {
    transform: translateX(0);
  }
}

@keyframes bubbleRise {
  0% {
    transform: translateY(0) scale(0.8);
    opacity: 0;
  }
  20% {
    opacity: 0.75;
  }
  100% {
    transform: translateY(-160px) scale(1.2);
    opacity: 0;
  }
}

/* Slightly slower, viscous oil slosh cadence */
.wave-front {
  animation: waveSlideFront 4.4s linear infinite;
}

.wave-back {
  animation: waveSlideBack 7s linear infinite;
}

.bubble {
  animation: bubbleRise 4.8s ease-in infinite;
}
.b-1 { animation-delay: 0s; animation-duration: 4.3s; }
.b-2 { animation-delay: 1.2s; animation-duration: 5.2s; }
.b-3 { animation-delay: 2.3s; animation-duration: 4.0s; }
.b-4 { animation-delay: 3.1s; animation-duration: 4.9s; }
</style>
