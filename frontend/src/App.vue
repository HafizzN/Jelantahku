<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import Navbar from "./components/Navbar.vue";
import FloatingChatWidget from "./components/FloatingChatWidget.vue";
import CommandPalette from "./components/CommandPalette.vue";
import ToastContainer from "./components/ToastContainer.vue";

const scrollProgress = ref(0);

function updateScroll() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - doc.clientHeight;
  scrollProgress.value = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
}

onMounted(() => window.addEventListener("scroll", updateScroll, { passive: true }));
onUnmounted(() => window.removeEventListener("scroll", updateScroll));
</script>

<template>
  <div class="relative min-h-screen flex flex-col bg-[#FAF9F6] text-[#374151] overflow-x-clip">
    <!-- Top Animated Scroll Progress Line -->
    <div class="fixed top-0 left-0 right-0 z-[120] h-[3px] bg-transparent pointer-events-none">
      <div
        class="h-full bg-gradient-to-r from-[#133C2D] via-[#E59A24] to-[#133C2D] transition-[width] duration-150 ease-out"
        :style="{ width: `${scrollProgress}%` }"
      ></div>
    </div>

    <!-- Rich Warm Glassmorphism Ambient Mesh (Porcelain · Lemon Chiffon · Golden Orange · Evergreen) -->
    <div
      class="pointer-events-none fixed inset-0 -z-10"
      style="
        background:
          radial-gradient(circle at 12% 10%, rgba(254, 243, 199, 0.92), transparent 44%),
          radial-gradient(circle at 86% 14%, rgba(229, 154, 36, 0.22), transparent 40%),
          radial-gradient(circle at 80% 78%, rgba(19, 60, 45, 0.14), transparent 45%),
          radial-gradient(circle at 18% 82%, rgba(254, 243, 199, 0.78), transparent 42%);
      "
    ></div>

    <Navbar />
    <main class="flex-1">
      <router-view v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
    <footer class="mt-16 border-t border-white/70 bg-white/65 backdrop-blur-md py-6 px-6 text-center text-xs font-medium text-[#374151]">
      © 2026 <strong class="text-[#133C2D]">JelantahKu</strong> · Tim 4 (Kelompok 4). All rights reserved.
    </footer>
    <FloatingChatWidget />
    <CommandPalette />
    <ToastContainer />
  </div>
</template>
