<script setup lang="ts">
import { onMounted } from "vue";
import { useUiStore } from "./stores/ui";
import AppShell from "./components/AppShell.vue";
import OilSpillOverlay from "./components/OilSpillOverlay.vue";
import FloatingChatWidget from "./components/FloatingChatWidget.vue";
import CommandPalette from "./components/CommandPalette.vue";
import ToastContainer from "./components/ToastContainer.vue";

const ui = useUiStore();

onMounted(() => {
  ui.initTheme();
});
</script>

<template>
  <div class="relative min-h-screen overflow-x-clip">
    <!-- Fullscreen Viscous Golden Cooking Oil Spill Cascade -->
    <OilSpillOverlay variant="fullscreen" />

    <!-- Unified Frosted Frame + Left 56px Icon Rail across ALL Pages -->
    <AppShell>
      <router-view v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </AppShell>

    <FloatingChatWidget />
    <CommandPalette />
    <ToastContainer />
  </div>
</template>
