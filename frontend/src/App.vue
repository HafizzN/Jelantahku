<script setup lang="ts">
import Navbar from "./components/Navbar.vue";
import FloatingChatWidget from "./components/FloatingChatWidget.vue";
</script>

<template>
  <div class="min-h-screen flex flex-col bg-[#f8fdf5] text-[#0e0f0c]">
    <Navbar />
    <main class="flex-1">
      <router-view v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
    <footer class="mt-16 border-t border-slate-200 bg-white py-8 text-center text-xs font-medium text-slate-500">
      <strong class="text-[#123802]">JelantahKu</strong> · Ekonomi Sirkular Minyak Jelantah Kota Padang · Vue.js 3 + Express.js 5 + Neon PostgreSQL
    </footer>
    <FloatingChatWidget />
  </div>
</template>
