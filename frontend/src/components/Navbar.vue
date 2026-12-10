<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "../stores/auth";
import BrandLogo from "./BrandLogo.vue";
import AppIcon from "./AppIcon.vue";
import { LogOut, Menu, X } from "lucide-vue-next";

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
  <!-- Floating Botanical Capsule Island Dock -->
  <header class="sticky top-3 z-50 px-4 sm:px-6">
    <div
      class="mx-auto flex max-w-[1240px] items-center justify-between gap-3 rounded-full border border-[#C8D5B9] bg-[#FAF3DD]/82 px-4 py-2.5 shadow-[0_16px_38px_-16px_rgba(30,53,38,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl sm:px-6"
    >
      <router-link to="/" aria-label="JelantahKu Beranda" class="shrink-0">
        <BrandLogo :size="38" />
      </router-link>

      <!-- Recessed Tea-Green Navigation Pill Track -->
      <nav
        class="hidden items-center gap-1 rounded-full border border-[#C8D5B9]/80 bg-[#C8D5B9]/35 p-1 lg:flex"
      >
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] transition-all duration-250 active:scale-95"
          :class="
            route.path === item.to
              ? 'bg-[#4A7C59] font-bold text-[#FAF3DD] shadow-[0_4px_12px_-2px_rgba(74,124,89,0.5)]'
              : 'font-semibold text-[#1E3526]/80 hover:bg-[#FAF3DD]/80 hover:text-[#1E3526]'
          "
        >
          {{ item.label }}
        </router-link>
      </nav>

      <div class="flex items-center gap-2">
        <button
          @click="openCommandPalette"
          title="Cari cepat (Ctrl+K)"
          class="hidden items-center gap-1.5 rounded-full border border-[#C8D5B9] bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#3D5B47] transition hover:border-[#68B0AB] hover:bg-white hover:text-[#1E3526] md:flex cursor-pointer"
        >
          <AppIcon name="search" :size="15" />
          <kbd class="font-mono text-[10px] font-bold text-[#4A7C59]">Ctrl K</kbd>
        </button>

        <template v-if="auth.isAuthenticated">
          <router-link
            to="/akun"
            class="hidden items-center gap-2 rounded-full border border-[#8FC0A9] bg-white/80 px-3.5 py-1.5 text-xs font-bold text-[#1E3526] transition hover:border-[#4A7C59] hover:bg-white sm:flex"
          >
            <AppIcon name="user" :size="18" />
            <span class="max-w-[10rem] truncate">{{ auth.actor?.display_name }}</span>
          </router-link>
          <button
            @click="handleLogout"
            class="flex items-center gap-1.5 rounded-full border border-[#C8D5B9] bg-white/75 px-3.5 py-1.5 text-xs font-bold text-[#3D5B47] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
          >
            <LogOut class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">Keluar</span>
          </button>
        </template>
        <template v-else>
          <router-link
            to="/masuk"
            class="rounded-full border border-[#8FC0A9] bg-white/75 px-4 py-1.5 text-xs font-bold text-[#1E3526] transition hover:border-[#4A7C59] hover:bg-white"
          >
            Masuk
          </router-link>
          <router-link
            v-magnetic
            to="/masuk"
            class="btn-lime px-5 py-1.5 text-xs"
          >
            Daftar
          </router-link>
        </template>

        <button
          @click="mobileOpen = !mobileOpen"
          class="rounded-full border border-[#C8D5B9] bg-white/80 p-2 text-[#1E3526] lg:hidden"
          aria-label="Menu"
        >
          <X v-if="mobileOpen" class="h-4 w-4" />
          <Menu v-else class="h-4 w-4" />
        </button>
      </div>
    </div>

    <!-- Mobile Dropdown Island -->
    <transition name="page">
      <div
        v-if="mobileOpen"
        class="mx-auto mt-2 max-w-[1240px] rounded-3xl border border-[#C8D5B9] bg-[#FAF3DD]/95 p-4 shadow-xl backdrop-blur-xl lg:hidden"
      >
        <div class="flex flex-wrap gap-2">
          <router-link
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            @click="mobileOpen = false"
            class="rounded-full px-4 py-2 text-xs font-bold"
            :class="
              route.path === item.to
                ? 'bg-[#4A7C59] text-[#FAF3DD]'
                : 'border border-[#C8D5B9] bg-white/70 text-[#1E3526]'
            "
          >
            {{ item.label }}
          </router-link>
        </div>
      </div>
    </transition>
  </header>
</template>
