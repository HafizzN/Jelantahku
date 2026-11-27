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
  <div class="relative min-h-screen flex flex-col bg-[#f8fdf5] text-[#0e0f0c] overflow-x-clip">
    <!-- Top Animated Scroll Progress Line -->
    <div class="fixed top-0 left-0 right-0 z-[120] h-[3px] bg-transparent pointer-events-none">
      <div
        class="h-full bg-gradient-to-r from-[#123802] via-[#82eb34] to-[#207505] transition-[width] duration-150 ease-out"
        :style="{ width: `${scrollProgress}%` }"
      ></div>
    </div>

    <!-- Lightweight Static Eco Glow (Zero GPU Blur Repaint) -->
    <div
      class="pointer-events-none fixed inset-0 -z-10"
      style="background: radial-gradient(circle at 12% 8%, rgba(130,235,52,0.14), transparent 38%), radial-gradient(circle at 88% 22%, rgba(222,247,205,0.6), transparent 42%);"
    ></div>

    <Navbar />
    <main class="flex-1">
      <router-view v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
    <footer class="mt-16 border-t border-slate-200 bg-white/90 backdrop-blur py-8 text-center text-xs font-medium text-slate-500">
      <strong class="text-[#123802]">JelantahKu</strong> · Ekonomi Sirkular Minyak Jelantah Kota Padang · Vue.js 3 + Express.js 5 + Neon PostgreSQL
    </footer>
    <FloatingChatWidget />
    <CommandPalette />
    <ToastContainer />
  </div>
</template>
