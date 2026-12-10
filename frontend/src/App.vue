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
  <div class="relative min-h-screen flex flex-col bg-[#FAF3DD] text-[#1E3526] overflow-x-clip">
    <!-- Top Kinetic Lagoon-to-Jungle Scroll Progress Ribbon -->
    <div class="fixed top-0 left-0 right-0 z-[120] h-[3.5px] bg-transparent pointer-events-none">
      <div
        class="h-full bg-gradient-to-r from-[#4A7C59] via-[#68B0AB] to-[#8FC0A9] transition-[width] duration-150 ease-out"
        :style="{ width: `${scrollProgress}%` }"
      ></div>
    </div>

    <!-- Botanical Ambient Mesh + Organic Morphing Tea/Lagoon Aura + Tactile Paper Grain -->
    <div
      class="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style="
        background:
          radial-gradient(circle at 10% 12%, rgba(200, 213, 185, 0.72), transparent 45%),
          radial-gradient(circle at 88% 16%, rgba(104, 176, 171, 0.28), transparent 42%),
          radial-gradient(circle at 82% 82%, rgba(143, 192, 169, 0.34), transparent 48%),
          radial-gradient(circle at 18% 84%, rgba(74, 124, 89, 0.14), transparent 42%);
      "
    >
      <!-- Subtle Morphing Botanical Watermark Shape (GPU transform + border-radius) -->
      <div
        class="morph-aura absolute -top-24 -right-24 h-[420px] w-[420px] bg-gradient-to-br from-[#8FC0A9]/25 via-[#68B0AB]/20 to-[#C8D5B9]/30"
      ></div>
      <div
        class="morph-aura absolute -bottom-28 -left-24 h-[380px] w-[380px] bg-gradient-to-tr from-[#C8D5B9]/35 via-[#8FC0A9]/20 to-transparent"
        style="animation-delay: -6s;"
      ></div>
    </div>

    <!-- Ultra-lightweight Editorial Paper Grain SVG Texture -->
    <svg class="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-[0.032]" aria-hidden="true">
      <filter id="botanical-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" />
      </filter>
      <rect width="100%" height="100%" filter="url(#botanical-grain)" />
    </svg>

    <Navbar />
    <main class="flex-1">
      <router-view v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>

    <footer class="mt-20 border-t border-[#C8D5B9]/80 bg-[#FAF3DD]/75 backdrop-blur-md py-7 px-6 text-center text-xs font-medium text-[#3D5B47]">
      <div class="mx-auto flex max-w-[1220px] flex-col items-center justify-between gap-2 sm:flex-row">
        <span>
          © 2026 <strong class="font-display text-sm text-[#1E3526]">JelantahKu</strong> · Tim 4 (Kelompok 4). All rights reserved.
        </span>
        <span class="inline-flex items-center gap-2 rounded-full border border-[#C8D5B9] bg-white/60 px-3 py-1 font-mono text-[10px] text-[#4A7C59]">
          <span class="h-1.5 w-1.5 rounded-full bg-[#68B0AB]"></span>
          Circular Bio-Economy · Kota Padang
        </span>
      </div>
    </footer>
    <FloatingChatWidget />
    <CommandPalette />
    <ToastContainer />
  </div>
</template>
