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
    label: "Bio-Chamber",
  }
);

const uid = `vessel-${Math.random().toString(36).slice(2, 8)}`;

// Clamp percentage between 10% and 94% so wave crest is always visible inside chamber
const fillPct = computed(() => {
  const raw = (props.liters / Math.max(props.maxLiters, 1)) * 100;
  return Math.min(94, Math.max(10, raw));
});

// Y coordinate in 0..220 viewBox (top=0, bottom=220)
const fluidTopY = computed(() => 220 - (fillPct.value / 100) * 196 - 10);
</script>

<template>
  <div class="relative flex flex-col items-center select-none">
    <div
      class="relative h-52 w-36 overflow-hidden rounded-[36px] border-2 border-[#FAF3DD]/55 bg-[#1B3325]/55 shadow-[inset_0_4px_24px_rgba(0,0,0,0.28),0_16px_32px_-12px_rgba(27,51,37,0.45)] backdrop-blur-md"
    >
      <!-- Glass Specular Highlight Glare -->
      <div
        class="pointer-events-none absolute top-3 bottom-3 left-3 z-20 w-3 rounded-full bg-gradient-to-b from-white/40 via-white/15 to-transparent"
      ></div>

      <!-- Etched Calibration Ticks -->
      <div
        class="pointer-events-none absolute top-4 right-3 bottom-4 z-20 flex flex-col justify-between text-[9px] font-mono font-semibold text-[#FAF3DD]/65"
      >
        <span>100L —</span>
        <span>75L ·</span>
        <span>50L —</span>
        <span>25L ·</span>
        <span>0L —</span>
      </div>

      <!-- Sloshing Dual-Wave SVG -->
      <svg viewBox="0 0 140 220" preserveAspectRatio="none" class="h-full w-full">
        <defs>
          <linearGradient :id="`${uid}-front`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#68B0AB" />
            <stop offset="55%" stop-color="#4A7C59" />
            <stop offset="100%" stop-color="#274733" />
          </linearGradient>
          <linearGradient :id="`${uid}-back`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#8FC0A9" stop-opacity="0.82" />
            <stop offset="100%" stop-color="#4A7C59" stop-opacity="0.9" />
          </linearGradient>
        </defs>

        <!-- Smooth Vertical Level Group -->
        <g
          class="transition-transform duration-500 ease-out"
          :style="{ transform: `translateY(${fluidTopY}px)` }"
        >
          <!-- Back Sloshing Wave (#8FC0A9 Muted Teal) -->
          <path
            class="wave-back"
            d="M 0 10 Q 35 20, 70 10 T 140 10 T 210 10 T 280 10 L 280 260 L 0 260 Z"
            :fill="`url(#${uid}-back)`"
          />
          <!-- Front Sloshing Wave (#68B0AB -> #4A7C59 Tropical to Jungle Teal) -->
          <path
            class="wave-front"
            d="M 0 12 Q 35 2, 70 12 T 140 12 T 210 12 T 280 12 L 280 260 L 0 260 Z"
            :fill="`url(#${uid}-front)`"
          />
        </g>

        <!-- Rising Bio-Bubbles -->
        <circle cx="38" cy="200" r="3" fill="#FAF3DD" fill-opacity="0.45" class="bubble b-1" />
        <circle cx="68" cy="210" r="4.2" fill="#FAF3DD" fill-opacity="0.35" class="bubble b-2" />
        <circle cx="96" cy="205" r="2.5" fill="#C8D5B9" fill-opacity="0.5" class="bubble b-3" />
        <circle cx="54" cy="215" r="3.4" fill="#FAF3DD" fill-opacity="0.4" class="bubble b-4" />
      </svg>

      <!-- Center Readout Badge -->
      <div class="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex flex-col items-center">
        <span
          class="rounded-full border border-[#FAF3DD]/35 bg-[#1B3325]/80 px-3 py-0.5 font-mono text-xs font-bold text-[#FAF3DD] shadow-sm backdrop-blur-xs"
        >
          {{ liters }} L
        </span>
      </div>
    </div>
    <span class="mt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C8D5B9]">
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
    opacity: 0.7;
  }
  100% {
    transform: translateY(-165px) scale(1.25);
    opacity: 0;
  }
}

.wave-front {
  animation: waveSlideFront 3.8s linear infinite;
}

.wave-back {
  animation: waveSlideBack 6.2s linear infinite;
}

.bubble {
  animation: bubbleRise 4.2s ease-in infinite;
}
.b-1 { animation-delay: 0s; animation-duration: 3.9s; }
.b-2 { animation-delay: 1.1s; animation-duration: 4.8s; }
.b-3 { animation-delay: 2.2s; animation-duration: 3.6s; }
.b-4 { animation-delay: 2.9s; animation-duration: 4.4s; }
</style>
