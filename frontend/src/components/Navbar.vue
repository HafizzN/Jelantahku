<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "../stores/auth";
import BrandLogo from "./BrandLogo.vue";
import {
  Home,
  LayoutDashboard,
  Droplets,
  Wallet,
  ShoppingBag,
  Trophy,
  UtensilsCrossed,
  Truck,
  Store,
  Factory,
  Sliders,
  Search,
  UserRound,
  LogOut,
  Menu,
  X,
  Sparkles,
} from "lucide-vue-next";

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
      { label: "Beranda", to: "/", icon: Home },
      { label: "Katalog Promo", to: "/katalog", icon: ShoppingBag },
      { label: "Peringkat", to: "/leaderboard", icon: Trophy },
    ];
  }
  const items = [
    { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
    { label: "Setor", to: "/setor/baru", icon: Droplets },
    { label: "Dompet", to: "/dompet", icon: Wallet },
    { label: "Katalog", to: "/katalog", icon: ShoppingBag },
    { label: "Peringkat", to: "/leaderboard", icon: Trophy },
  ];
  if (auth.actor?.culinary_donor_id) items.push({ label: "Usaha", to: "/usaha", icon: UtensilsCrossed });
  if (auth.hasRole("operator", "collector") || auth.hasRole("operator", "ops")) {
    items.push({ label: "Petugas", to: "/petugas", icon: Truck });
  }
  if (auth.hasRole("merchant")) items.push({ label: "Merchant", to: "/merchant", icon: Store });
  if (auth.hasRole("processor") || auth.hasRole("operator", "ops")) {
    items.push({ label: "Fasilitas", to: "/fasilitas", icon: Factory });
  }
  if (
    auth.hasRole("operator", "ops") ||
    auth.hasRole("operator", "finance") ||
    auth.hasRole("operator", "reviewer")
  ) {
    items.push({ label: "Operasional", to: "/operasional", icon: Sliders });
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
  <!-- Interactive Floating Botanical Glass Dock -->
  <header class="sticky top-3.5 z-50 px-4 sm:px-6">
    <div
      class="mx-auto flex max-w-[1240px] items-center justify-between gap-3 rounded-[28px] border border-[#8FC0A9]/75 bg-gradient-to-r from-[#FAF3DD]/90 via-white/85 to-[#FAF3DD]/90 px-4 py-2.5 shadow-[0_18px_42px_-16px_rgba(30,53,38,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl sm:px-5"
    >
      <!-- Brand -->
      <router-link to="/" aria-label="JelantahKu Beranda" class="shrink-0">
        <BrandLogo :size="38" />
      </router-link>

      <!-- Sleek Icon + Pill Navigation Track -->
      <nav
        class="hidden items-center gap-1 rounded-full border border-[#C8D5B9]/90 bg-[#FAF3DD]/85 p-1.5 shadow-[inset_0_2px_6px_rgba(30,53,38,0.06)] lg:flex"
      >
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="group relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] transition-all duration-250 active:scale-95"
          :class="
            route.path === item.to
              ? 'bg-gradient-to-r from-[#213C2B] via-[#345F43] to-[#4A7C59] font-bold text-[#FAF3DD] shadow-[0_6px_16px_-4px_rgba(33,60,43,0.55)]'
              : 'font-semibold text-[#1E3526]/80 hover:bg-[#C8D5B9]/55 hover:text-[#1E3526]'
          "
        >
          <component
            :is="item.icon"
            class="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110"
            :class="route.path === item.to ? 'text-[#FBBF24]' : 'text-[#4A7C59]'"
          />
          <span>{{ item.label }}</span>
          <span
            v-if="route.path === item.to"
            class="ml-0.5 h-1.5 w-1.5 rounded-full bg-[#FBBF24] shadow-[0_0_6px_#FBBF24]"
          ></span>
        </router-link>
      </nav>

      <!-- Right Action Capsule -->
      <div class="flex items-center gap-2">
        <button
          @click="openCommandPalette"
          title="Pencarian cepat (Ctrl+K)"
          class="group hidden items-center gap-2 rounded-full border border-[#C8D5B9] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#3D5B47] shadow-2xs transition hover:border-[#68B0AB] hover:bg-white hover:text-[#1E3526] md:flex cursor-pointer"
        >
          <Search class="h-3.5 w-3.5 text-[#4A7C59] transition-transform group-hover:scale-110" />
          <span class="hidden 2xl:inline text-[11.5px]">Cari</span>
          <kbd class="rounded-md bg-[#FAF3DD] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1E3526] ring-1 ring-[#C8D5B9]">
            ⌘K
          </kbd>
        </button>

        <template v-if="auth.isAuthenticated">
          <router-link
            to="/akun"
            class="hidden items-center gap-2 rounded-full border border-[#8FC0A9] bg-white/90 py-1 pr-1.5 pl-1.5 2xl:pr-3.5 text-xs font-bold text-[#1E3526] shadow-2xs transition hover:border-[#4A7C59] hover:bg-white sm:flex"
          >
            <span class="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#4A7C59] to-[#68B0AB] text-[#FAF3DD]">
              <UserRound class="h-3.5 w-3.5" />
            </span>
            <span class="hidden max-w-[7.5rem] truncate 2xl:inline">{{ auth.actor?.display_name?.split(' ')[0] }}</span>
          </router-link>
          <button
            @click="handleLogout"
            class="flex items-center gap-1.5 rounded-full border border-[#C8D5B9] bg-white/85 px-3.5 py-1.5 text-xs font-bold text-[#3D5B47] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
          >
            <LogOut class="h-3.5 w-3.5" />
            <span class="hidden 2xl:inline">Keluar</span>
          </button>
        </template>
        <template v-else>
          <router-link
            to="/masuk"
            class="rounded-full border border-[#8FC0A9] bg-white/85 px-4 py-1.5 text-xs font-bold text-[#1E3526] transition hover:border-[#4A7C59] hover:bg-white"
          >
            Masuk
          </router-link>
          <router-link
            v-magnetic
            to="/masuk"
            class="btn-lime inline-flex items-center gap-1.5 px-4.5 py-1.5 text-xs"
          >
            <Sparkles class="h-3.5 w-3.5 text-[#FDE047]" />
            <span>Daftar</span>
          </router-link>
        </template>

        <button
          @click="mobileOpen = !mobileOpen"
          class="rounded-full border border-[#C8D5B9] bg-white/90 p-2 text-[#1E3526] lg:hidden cursor-pointer"
          aria-label="Menu"
        >
          <X v-if="mobileOpen" class="h-4 w-4" />
          <Menu v-else class="h-4 w-4" />
        </button>
      </div>
    </div>

    <!-- Mobile Drawer Island -->
    <transition name="page">
      <div
        v-if="mobileOpen"
        class="mx-auto mt-2 max-w-[1240px] rounded-3xl border border-[#8FC0A9]/75 bg-[#FAF3DD]/96 p-4 shadow-xl backdrop-blur-xl lg:hidden"
      >
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <router-link
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            @click="mobileOpen = false"
            class="flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition"
            :class="
              route.path === item.to
                ? 'bg-[#213C2B] text-[#FAF3DD]'
                : 'border border-[#C8D5B9] bg-white/80 text-[#1E3526]'
            "
          >
            <component
              :is="item.icon"
              class="h-4 w-4"
              :class="route.path === item.to ? 'text-[#FBBF24]' : 'text-[#4A7C59]'"
            />
            <span>{{ item.label }}</span>
          </router-link>
        </div>
      </div>
    </transition>
  </header>
</template>
