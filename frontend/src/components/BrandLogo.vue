<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number;
    showText?: boolean;
  }>(),
  {
    size: 42,
    showText: true,
  }
);
</script>

<template>
  <div class="group inline-flex items-center gap-3">
    <div class="transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
      <svg
        :width="size"
        :height="size"
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        class="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="logo-lime-grad" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#82eb34" />
            <stop offset="60%" stop-color="#67e028" />
            <stop offset="100%" stop-color="#34c747" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="16" fill="#123802" />
        <circle cx="24" cy="24" r="17" stroke="#82eb34" stroke-width="2" stroke-dasharray="3 3" opacity="0.35" />
        <path
          d="M24 10.5C24 10.5 14.5 21 14.5 27.5C14.5 32.7467 18.7533 37 24 37C29.2467 37 33.5 32.7467 33.5 27.5C33.5 21 24 10.5 24 10.5Z"
          fill="url(#logo-lime-grad)"
        />
        <path
          d="M24 17.5C24 17.5 19 23.5 19 27.5C19 30.2614 21.2386 32.5 24 32.5C26.7614 32.5 29 30.2614 29 27.5C29 23.5 24 17.5 24 17.5Z"
          fill="#123802"
        />
        <path
          d="M22.5 25C22.5 25 21 28 22 29.5C22.8 30.5 24.5 30.5 25.5 29.5C26.5 28.5 26 26.5 26 26.5C26 26.5 24.5 27.5 23.5 26.5C23 25.8 22.5 25 22.5 25Z"
          fill="#82eb34"
        />
        <circle cx="34" cy="14" r="2.5" fill="#82eb34" />
      </svg>
    </div>

    <div v-if="showText" class="flex flex-col">
      <span class="text-xl font-extrabold tracking-tight text-[#0e0f0c] leading-none">
        Jelantah<span class="text-[#207505]">Ku</span>
      </span>
      <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-1">
        Ekonomi Sirkular Minyak
      </span>
    </div>
  </div>
</template>
