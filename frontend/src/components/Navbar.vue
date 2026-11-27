<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "../stores/auth";
import BrandLogo from "./BrandLogo.vue";
import { LogOut, User, Menu, X, Search } from "lucide-vue-next";

function openCommandPalette() {
  window.dispatchEvent(new CustomEvent("open-command-palette"));
}

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const mobileOpen = ref(false);

const navItems = computed(() => {
  if (!auth.isAuthenticated) {
    return [
      { label: "Beranda", to: "/" },
      { label: "Katalog", to: "/katalog" },
      { label: "Peringkat", to: "/leaderboard" },
    ];
  }
  const items = [
    { label: "Dashboard", to: "/dashboard" },
    { label: "Setor", to: "/setor/baru" },
    { label: "Dompet", to: "/dompet" },
    { label: "Katalog", to: "/katalog" },
    { label: "Peringkat", to: "/leaderboard" },
  ];
  if (auth.actor?.culinary_donor_id) items.push({ label: "Usaha", to: "/usaha" });
  if (auth.hasRole("operator", "collector") || auth.hasRole("operator", "ops")) {
    items.push({ label: "Petugas", to: "/petugas" });
  }
  if (auth.hasRole("merchant")) items.push({ label: "Merchant", to: "/merchant" });
  if (auth.hasRole("processor") || auth.hasRole("operator", "ops")) {
    items.push({ label: "Fasilitas", to: "/fasilitas" });
  }
  if (
    auth.hasRole("operator", "ops") ||
    auth.hasRole("operator", "finance") ||
    auth.hasRole("operator", "reviewer")
  ) {
    items.push({ label: "Operasional", to: "/operasional" });
  }
  return items;
});

async function handleLogout() {
  await auth.logout();
  mobileOpen.value = false;
  router.push("/");
}
</script>

<template>
  <header class="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
    <div class="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3.5 md:px-8">
      <router-link to="/" aria-label="JelantahKu Beranda">
        <BrandLogo :size="40" />
      </router-link>

      <nav class="hidden flex-1 items-center gap-1 lg:flex">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] transition-all duration-200 active:scale-95"
          :class="
            route.path === item.to
              ? 'bg-[#123802] font-bold text-white shadow-sm'
              : 'font-medium text-slate-700 hover:bg-[#def7cd] hover:text-[#123802]'
          "
        >
          {{ item.label }}
        </router-link>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <button
          @click="openCommandPalette"
          title="Cari cepat atau ganti role (Ctrl+K)"
          class="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-[#f8fdf5] px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#82eb34] hover:bg-[#def7cd] hover:text-[#123802] md:flex cursor-pointer"
        >
          <Search class="h-3.5 w-3.5 text-[#207505]" />
          <kbd class="font-mono text-[10px] font-bold text-slate-500">Ctrl K</kbd>
        </button>

        <template v-if="auth.isAuthenticated">
          <router-link
            to="/akun"
            class="hidden items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0e0f0c] transition hover:bg-[#def7cd] sm:flex"
          >
            <User class="h-4 w-4 text-[#123802]" />
            <span class="max-w-[11rem] truncate">{{ auth.actor?.display_name }}</span>
          </router-link>
          <button
            @click="handleLogout"
            class="flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
          >
            <LogOut class="h-4 w-4" />
            <span class="hidden sm:inline">Keluar</span>
          </button>
        </template>
        <template v-else>
          <router-link
            to="/masuk"
            class="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-[#0e0f0c] transition hover:bg-[#def7cd]"
          >
            Masuk
          </router-link>
          <router-link
            to="/masuk"
            class="btn-lime px-5 py-2 text-sm"
          >
            Daftar
          </router-link>
        </template>

        <button
          @click="mobileOpen = !mobileOpen"
          class="rounded-full border border-slate-200 bg-white p-2 text-slate-700 lg:hidden"
          aria-label="Menu"
        >
          <X v-if="mobileOpen" class="h-5 w-5" />
          <Menu v-else class="h-5 w-5" />
        </button>
      </div>
    </div>

    <transition name="page">
      <div v-if="mobileOpen" class="border-t border-slate-200 bg-white px-6 py-4 lg:hidden">
        <div class="flex flex-wrap gap-2">
          <router-link
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            @click="mobileOpen = false"
            class="rounded-full px-4 py-2 text-sm font-semibold"
            :class="route.path === item.to ? 'bg-[#123802] text-white' : 'bg-[#f4fcf0] text-[#123802]'"
          >
            {{ item.label }}
          </router-link>
        </div>
      </div>
    </transition>
  </header>
</template>
