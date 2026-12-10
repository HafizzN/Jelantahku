<script setup lang="ts">
import { computed } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "../stores/auth";
import BrandLogo from "./BrandLogo.vue";
import { LogOut, User } from "lucide-vue-next";

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

// Struktur menu disalin dari navigasi aplikasi lama (src/app/layout.tsx)
const links = computed(() => {
  if (!auth.isAuthenticated) {
    return [
      { href: "/", label: "Beranda" },
      { href: "/katalog", label: "Katalog" },
      { href: "/leaderboard", label: "Peringkat" },
    ];
  }
  const items = [
    { href: "/", label: "Beranda" },
    { href: "/dashboard", label: "Dashboard" },
    { href: "/setor/baru", label: "Setor" },
    { href: "/dompet", label: "Dompet" },
    { href: "/katalog", label: "Katalog" },
    { href: "/leaderboard", label: "Peringkat" },
  ];
  if (auth.actor?.culinary_donor_id) items.push({ href: "/usaha", label: "Green Badge" });
  if (auth.hasRole("operator", "collector") || auth.hasRole("operator", "ops")) {
    items.push({ href: "/petugas", label: "Petugas" });
  }
  if (auth.hasRole("processor") || auth.hasRole("operator", "ops")) {
    items.push({ href: "/fasilitas", label: "Fasilitas" });
  }
  if (auth.hasRole("merchant")) items.push({ href: "/merchant", label: "Merchant" });
  if (
    auth.hasRole("operator", "ops") ||
    auth.hasRole("operator", "finance") ||
    auth.hasRole("operator", "reviewer")
  ) {
    items.push({ href: "/operasional", label: "Operasional" });
  }
  return items;
});

function isActive(href: string) {
  return href === "/" ? route.path === "/" : route.path.startsWith(href);
}

async function handleLogout() {
  await auth.logout();
  router.push("/");
}
</script>

<template>
  <header class="sticky top-0 z-[100] border-b border-slate-200 bg-white/95 backdrop-blur">
    <div class="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-3 px-6 py-4 md:px-10">
      <router-link to="/" aria-label="JelantahKu Beranda">
        <BrandLogo :size="42" />
      </router-link>

      <nav
        aria-label="Menu utama"
        class="order-3 -mx-1 flex w-full gap-1.5 overflow-x-auto px-1 md:order-none md:w-auto md:flex-1"
      >
        <router-link
          v-for="item in links"
          :key="item.href"
          :to="item.href"
          :aria-current="isActive(item.href) ? 'page' : undefined"
          class="whitespace-nowrap rounded-full px-5 py-2.5 text-sm transition-all duration-200 active:scale-95"
          :class="
            isActive(item.href)
              ? 'bg-[#163300] font-bold text-white shadow-sm'
              : 'font-medium text-slate-700 hover:bg-[#e2f6d5]'
          "
        >
          {{ item.label }}
        </router-link>
      </nav>

      <div class="ml-auto flex items-center gap-3">
        <template v-if="auth.isAuthenticated">
          <router-link
            to="/akun"
            class="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0e0f0c] transition-all duration-200 hover:bg-[#e2f6d5] active:scale-95"
          >
            <User class="h-4 w-4 text-[#163300]" />
            <span class="max-w-[12rem] truncate">{{ auth.actor?.display_name }}</span>
          </router-link>
          <button
            type="button"
            @click="handleLogout"
            class="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-200 hover:bg-rose-50 hover:text-rose-800 active:scale-95"
          >
            <LogOut class="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </template>
        <template v-else>
          <router-link
            to="/masuk"
            class="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-[#0e0f0c] transition-all duration-200 hover:bg-[#e2f6d5] active:scale-95"
          >
            Masuk
          </router-link>
          <router-link
            to="/masuk"
            class="rounded-full bg-[#9fe870] px-5 py-2 text-sm font-bold text-[#163300] transition-all duration-200 hover:scale-105 hover:bg-[#8ee05c] active:scale-95"
          >
            Daftar
          </router-link>
        </template>
      </div>
    </div>
  </header>
</template>
