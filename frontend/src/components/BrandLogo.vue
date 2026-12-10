<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number;
    showText?: boolean;
  }>(),
  {
    size: 40,
    showText: true,
  }
);
</script>

<template>
  <div class="group inline-flex items-center gap-3">
    <div
      class="flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-0.5 ring-2 ring-[#8FC0A9]/65 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 group-active:scale-95"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <img
        src="/images/logo-jelantahku.jpg"
        alt="Logo JelantahKu"
        class="h-full w-full object-contain"
      />
    </div>

    <div v-if="showText" class="flex flex-col">
      <span class="font-display text-xl font-extrabold tracking-tight text-[#1E3526] leading-none">
        Jelantah<span class="font-editorial-italic text-[#4A7C59]">Ku</span>
      </span>
      <span class="font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#4A7C59] mt-1">
        Circular Bio-Tech
      </span>
    </div>
  </div>
</template>
