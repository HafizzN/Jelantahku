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
    <div
      class="flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-0.5 ring-1 ring-slate-200/80 shadow-xs transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <img
        src="/images/logo-jelantahku.jpg"
        alt="Logo JelantahKu"
        class="h-full w-full object-contain"
      />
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
