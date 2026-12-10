<script setup lang="ts">
import { useToastStore } from "../stores/toast";
import AppIcon from "./AppIcon.vue";

const toast = useToastStore();

const confettiParticles = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${8 + ((i * 7) % 84)}%`,
  delay: `${(i % 5) * 65}ms`,
  color: i % 3 === 0 ? "#68B0AB" : i % 3 === 1 ? "#4A7C59" : "#8FC0A9",
}));
</script>

<template>
  <!-- Ultra-Lightweight Eco Confetti Burst -->
  <div v-if="toast.celebrating" class="pointer-events-none fixed inset-0 z-[150] overflow-hidden">
    <span
      v-for="p in confettiParticles"
      :key="p.id"
      class="confetti-bit absolute top-0 h-3 w-2 rounded-sm"
      :style="{ left: p.left, animationDelay: p.delay, backgroundColor: p.color }"
    ></span>
  </div>

  <!-- Floating Toasts -->
  <div class="pointer-events-none fixed top-20 right-5 z-[140] flex w-80 max-w-[calc(100vw-2.5rem)] flex-col gap-2.5">
    <transition-group name="toast-slide">
      <div
        v-for="item in toast.toasts"
        :key="item.id"
        class="pointer-events-auto flex items-start gap-3 rounded-2xl border border-[#1E3526]/15 bg-white p-3.5 shadow-[0_14px_34px_-10px_rgba(18,56,2,0.22)]"
      >
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAF3DD]">
          <AppIcon :name="item.variant === 'success' ? 'donation' : 'info'" :size="22" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-extrabold text-[#1E3526]">{{ item.title }}</div>
          <p v-if="item.detail" class="mt-0.5 text-[11px] text-slate-500">{{ item.detail }}</p>
        </div>
        <button
          @click="toast.dismiss(item.id)"
          class="rounded-full p-1 hover:bg-slate-100 cursor-pointer"
        >
          <AppIcon name="cancel" :size="16" />
        </button>
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
@keyframes confettiFall {
  0% {
    transform: translateY(-20px) rotate(0deg);
    opacity: 1;
  }
  100% {
    transform: translateY(72vh) rotate(520deg);
    opacity: 0;
  }
}

.confetti-bit {
  animation: confettiFall 1.25s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: opacity 0.25s ease, transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.toast-slide-enter-from {
  opacity: 0;
  transform: translateX(24px) scale(0.95);
}
.toast-slide-leave-to {
  opacity: 0;
  transform: translateX(24px) scale(0.95);
}
</style>
