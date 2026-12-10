<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import OilSpillOverlay from "./OilSpillOverlay.vue";
import {
  Home,
  LayoutDashboard,
  Plus,
  Wallet,
  ShoppingBag,
  Trophy,
  UtensilsCrossed,
  Truck,
  Store,
  Factory,
  Sliders,
  UserRound,
  LogOut,
  LogIn,
  Sparkles,
  Search,
  Droplets,
  Sun,
  Moon,
  Download,
  Bell,
} from "lucide-vue-next";

const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();
const showNotif = ref(false);

type RailItem = { label: string; to: string; icon: any };

const railItems = computed<RailItem[]>(() => {
  if (!auth.isAuthenticated) {
    return [
      { label: "Beranda", to: "/", icon: Home },
      { label: "Katalog poin", to: "/katalog", icon: ShoppingBag },
      { label: "Peringkat", to: "/leaderboard", icon: Trophy },
      { label: "Masuk & Daftar", to: "/masuk", icon: LogIn },
    ];
  }
  const items: RailItem[] = [
    { label: "Beranda", to: "/", icon: Home },
    { label: "Ringkasan tangki", to: "/dashboard", icon: LayoutDashboard },
    { label: "Setor baru", to: "/setor/baru", icon: Plus },
    { label: "Dompet", to: "/dompet", icon: Wallet },
    { label: "Katalog poin", to: "/katalog", icon: ShoppingBag },
    { label: "Peringkat", to: "/leaderboard", icon: Trophy },
  ];
  if (auth.actor?.culinary_donor_id) items.push({ label: "Usaha & Badge", to: "/usaha", icon: UtensilsCrossed });
  if (auth.hasRole("operator", "collector") || auth.hasRole("operator", "ops")) {
    items.push({ label: "Tugas petugas", to: "/petugas", icon: Truck });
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

const titles: Record<string, string> = {
  "/": "Ekonomi Sirkular",
  "/masuk": "Masuk & Daftar",
  "/dashboard": "Ringkasan tangki",
  "/setor/baru": "Jadwalkan penjemputan",
  "/dompet": "Dompet & Voucher QR",
  "/katalog": "Katalog poin",
  "/leaderboard": "Papan peringkat",
  "/usaha": "Usaha & Green Badge",
  "/petugas": "Tugas petugas",
  "/merchant": "Panel merchant",
  "/fasilitas": "Fasilitas biofuel",
  "/operasional": "Operasional",
  "/akun": "Akun saya",
};

const pageTitle = computed(() => titles[route.path] || "JelantahKu");

const firstName = computed(() => String(auth.actor?.display_name || "Pengguna").split(" ")[0]);

const initials = computed(() =>
  String(auth.actor?.display_name || "JK")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("")
);

function isActive(to: string) {
  if (to === "/") return route.path === "/";
  return route.path === to || route.path.startsWith(to + "/");
}

function openCommandPalette() {
  window.dispatchEvent(new CustomEvent("open-command-palette"));
}

async function logout() {
  showNotif.value = false;
  await auth.logout();
  router.push("/");
}
</script>

<template>
  <div class="d-wrap">
    <div class="app-frame">
      <!-- Subtle Golden Oil Spill Rim at Top Edge of Frame -->
      <OilSpillOverlay variant="rim" />

      <!-- LEFT 56px ICON RAIL (Consistent on ALL Pages including Home & Login) -->
      <nav class="rail" aria-label="Navigasi utama">
        <router-link to="/" class="rail-logo" aria-label="Beranda JelantahKu">
          <img src="/images/logo-jelantahku.jpg" alt="JelantahKu" />
          <span class="tip">JelantahKu</span>
        </router-link>

        <router-link
          v-for="item in railItems"
          :key="item.to"
          :to="item.to"
          class="rail-link"
          :class="{ 'is-active': isActive(item.to) }"
          :aria-current="isActive(item.to) ? 'page' : undefined"
        >
          <component :is="item.icon" class="rail-ic" />
          <span class="tip">{{ item.label }}</span>
        </router-link>

        <div class="rail-bottom">
          <button
            type="button"
            class="rail-link"
            :aria-label="ui.theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'"
            @click="ui.toggleTheme($event)"
          >
            <Sun v-if="ui.theme === 'dark'" class="rail-ic text-amber-400" />
            <Moon v-else class="rail-ic" />
            <span class="tip">{{ ui.theme === "dark" ? "Mode Terang" : "Mode Gelap" }}</span>
          </button>

          <template v-if="auth.isAuthenticated">
            <router-link to="/akun" class="rail-link" :class="{ 'is-active': isActive('/akun') }">
              <UserRound class="rail-ic" />
              <span class="tip">Akun saya</span>
            </router-link>
            <button type="button" class="rail-link rail-logout" aria-label="Keluar" @click="logout">
              <LogOut class="rail-ic" />
              <span class="tip">Keluar</span>
            </button>
          </template>
          <template v-else>
            <router-link
              to="/masuk?mode=register"
              class="rail-link"
              :class="{ 'is-active': route.path === '/masuk' && route.query.mode === 'register' }"
            >
              <Sparkles class="rail-ic" />
              <span class="tip">Daftar Akun</span>
            </router-link>
          </template>
        </div>
      </nav>

      <!-- RIGHT SHELL CONTENT -->
      <div class="frame-content">
        <!-- TOP HEADER BAR -->
        <header class="top">
          <router-link to="/" class="mobile-logo" aria-label="Beranda JelantahKu">
            <img src="/images/logo-jelantahku.jpg" alt="JelantahKu" />
          </router-link>

          <h1>{{ pageTitle }}</h1>

          <div class="search">
            <Search class="h-4 w-4 shrink-0 opacity-65" />
            <input
              v-model="ui.searchQuery"
              type="text"
              placeholder="Cari setoran, batch…"
              aria-label="Cari setoran, menu, atau batch"
              @keydown.enter="openCommandPalette"
            />
            <button type="button" class="kbd-btn" title="Pencarian Cepat (Ctrl+K)" @click="openCommandPalette">⌘K</button>
          </div>

          <button
            type="button"
            class="round round-search-mobile"
            title="Pencarian Cepat"
            aria-label="Cari"
            @click="openCommandPalette"
          >
            <Search class="h-4 w-4" />
          </button>

          <!-- Golden Oil Spill Trigger -->
          <button
            type="button"
            class="round round-oil"
            title="Tuang Animasi Minyak"
            aria-label="Tuang Animasi Minyak"
            @click="ui.triggerOilSpill($event)"
          >
            <Droplets class="h-4 w-4 text-[#D97706]" />
          </button>

          <!-- Dark / Light Mode Toggle -->
          <button
            type="button"
            class="round"
            :title="ui.theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'"
            aria-label="Ganti Mode Gelap atau Terang"
            @click="ui.toggleTheme($event)"
          >
            <Sun v-if="ui.theme === 'dark'" class="h-4 w-4 text-[#FBBF24]" />
            <Moon v-else class="h-4 w-4" />
          </button>

          <!-- Download Certificate / Report on Dashboard -->
          <button
            v-if="auth.isAuthenticated && route.path === '/dashboard'"
            type="button"
            class="round"
            title="Unduh Sertifikat / Laporan"
            aria-label="Unduh atau lihat laporan"
            @click="ui.triggerCertOrReport()"
          >
            <Download class="h-4 w-4" />
          </button>

          <!-- Notification Bell -->
          <div class="relative">
            <button
              type="button"
              class="round"
              aria-label="Notifikasi"
              @click="showNotif = !showNotif"
            >
              <Bell class="h-4 w-4" />
              <span class="pip"></span>
            </button>

            <div v-if="showNotif" class="notif-pop">
              <div class="notif-head">
                <span>Status Ekosistem</span>
                <button type="button" @click="showNotif = false">Tutup</button>
              </div>
              <p class="notif-item">• Wilayah layanan Kota Padang aktif (Air Tawar Barat, Purus, Lolong, Jati).</p>
              <p class="notif-item">• Tarif resmi jelantah mulai Rp5.000/L + Green Points.</p>
              <p class="notif-item">• Gunakan tombol tetes minyak emas atau ikon Bulan/Matahari untuk mengganti mode.</p>
            </div>
          </div>

          <!-- User / Login Pill -->
          <router-link v-if="auth.isAuthenticated" to="/akun" class="who" title="Kelola akun saya">
            <span class="av">{{ initials }}</span>
            <span class="who-name">{{ firstName }}</span>
          </router-link>
          <router-link v-else to="/masuk" class="who" title="Masuk atau Daftar akun">
            <span class="av"><LogIn class="h-4 w-4" /></span>
            <span class="who-name">Masuk</span>
          </router-link>
        </header>

        <main class="frame-main">
          <slot />
        </main>

        <footer class="frame-foot">
          <span>
            © 2026 <strong>JelantahKu</strong> · Tim 4 (Kelompok 4). All rights reserved.
          </span>
          <span class="foot-badge">
            <span class="foot-dot"></span>
            Circular Bio-Economy · Kota Padang
          </span>
        </footer>
      </div>
    </div>

    <!-- MOBILE BOTTOM TAB BAR -->
    <nav class="tabbar" aria-label="Navigasi cepat">
      <router-link to="/" class="tab-link" :class="{ active: isActive('/') }">
        <Home class="h-5 w-5" />
        <span>Beranda</span>
      </router-link>

      <template v-if="auth.isAuthenticated">
        <router-link to="/dashboard" class="tab-link" :class="{ active: isActive('/dashboard') }">
          <LayoutDashboard class="h-5 w-5" />
          <span>Dasbor</span>
        </router-link>
        <router-link to="/setor/baru" class="tab-link" :class="{ active: isActive('/setor/baru') }">
          <Plus class="h-5 w-5" />
          <span>Setor</span>
        </router-link>
        <router-link to="/dompet" class="tab-link" :class="{ active: isActive('/dompet') }">
          <Wallet class="h-5 w-5" />
          <span>Dompet</span>
        </router-link>
        <router-link to="/akun" class="tab-link" :class="{ active: isActive('/akun') }">
          <UserRound class="h-5 w-5" />
          <span>Akun</span>
        </router-link>
      </template>

      <template v-else>
        <router-link to="/katalog" class="tab-link" :class="{ active: isActive('/katalog') }">
          <ShoppingBag class="h-5 w-5" />
          <span>Katalog</span>
        </router-link>
        <router-link to="/leaderboard" class="tab-link" :class="{ active: isActive('/leaderboard') }">
          <Trophy class="h-5 w-5" />
          <span>Peringkat</span>
        </router-link>
        <router-link to="/masuk" class="tab-link" :class="{ active: isActive('/masuk') }">
          <LogIn class="h-5 w-5" />
          <span>Masuk</span>
        </router-link>
        <button type="button" class="tab-link" @click="ui.toggleTheme()">
          <Sun v-if="ui.theme === 'dark'" class="h-5 w-5 text-amber-300" />
          <Moon v-else class="h-5 w-5" />
          <span>{{ ui.theme === "dark" ? "Terang" : "Gelap" }}</span>
        </button>
      </template>
    </nav>
  </div>
</template>

<style scoped>
.d-wrap {
  padding: 18px;
  min-height: 100vh;
}

.app-frame {
  position: relative;
  max-width: 1440px;
  margin: 0 auto;
  border-radius: 36px;
  padding: 26px 24px 22px 18px;
  background: var(--jk-frame);
  border: 1px solid var(--jk-frame-border);
  box-shadow: var(--jk-frame-shadow);
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 18px;
  transition: background 0.35s ease, border-color 0.35s ease;
}

/* LEFT 56px ICON RAIL */
.rail {
  position: sticky;
  top: 22px;
  align-self: start;
  height: calc(100vh - 80px);
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  padding-top: 6px;
  z-index: 30;
}

.rail-logo {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: #ffffff;
  padding: 3px;
  box-shadow: 0 0 0 2px rgba(127, 209, 190, 0.55);
  margin-bottom: 14px;
  display: grid;
  place-items: center;
  flex: none;
}
.rail-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 10px;
}

.rail-link {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  color: var(--jk-ink-3);
  position: relative;
  border: 0;
  background: transparent;
  cursor: pointer;
  flex: none;
  transition:
    background 0.25s,
    color 0.25s,
    transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.rail-ic {
  width: 19px;
  height: 19px;
}
.rail-link:hover {
  background: var(--jk-pill-bg);
  color: var(--jk-ink);
  transform: scale(1.08);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.rail-link.is-active {
  background: var(--jk-rail-active-bg);
  color: var(--jk-rail-active-fg);
  box-shadow: 0 8px 18px -8px rgba(11, 31, 28, 0.7);
}
.rail-logout:hover {
  background: #ffe4e6;
  color: #9f1239;
}

.rail-bottom {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--jk-line);
}

.rail .tip {
  position: absolute;
  left: 54px;
  white-space: nowrap;
  background: #0b1f1c;
  color: #f3f5ef;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 10px;
  border-radius: 8px;
  opacity: 0;
  transform: translateX(-6px);
  transition: 0.22s cubic-bezier(0.32, 0.72, 0, 1);
  pointer-events: none;
  z-index: 60;
  box-shadow: 0 8px 20px -6px rgba(11, 31, 28, 0.5);
}
.rail-logo:hover .tip,
.rail-link:hover .tip {
  opacity: 1;
  transform: none;
}

.frame-content {
  min-width: 0;
  display: flex;
  flex-direction: column;
  position: relative;
  z-index: 10;
}

/* TOP HEADER */
.top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
  padding-top: 6px;
}

.mobile-logo {
  display: none;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: #ffffff;
  padding: 2px;
  flex: none;
  box-shadow: 0 0 0 2px rgba(127, 209, 190, 0.5);
}
.mobile-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 9px;
}

.top h1 {
  font-size: clamp(22px, 2.5vw, 32px);
  font-weight: 800;
  letter-spacing: -0.035em;
  color: var(--jk-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top .search {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--jk-ink-3);
  font-weight: 600;
  font-size: 13.5px;
  padding: 0 10px 0 15px;
  height: 44px;
  border-radius: 99px;
  min-width: 240px;
  background: var(--jk-search-bg);
  border: 1px solid var(--jk-line);
  transition:
    border-color 0.2s,
    background 0.2s;
}
.top .search:focus-within {
  background: var(--jk-input-bg);
  border-color: #14b8a6;
}
.top .search input {
  border: 0;
  background: transparent !important;
  flex: 1;
  font-weight: 600;
  color: var(--jk-ink);
  min-width: 0;
}
.top .search input:focus {
  outline: none;
}

.kbd-btn {
  border: 0;
  background: var(--jk-tile-soft);
  border-radius: 7px;
  padding: 2px 7px;
  font-family: "JetBrains Mono", monospace;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--jk-ink-2);
  cursor: pointer;
}

.round {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--jk-pill-bg);
  color: var(--jk-ink);
  border: 1px solid var(--jk-line);
  cursor: pointer;
  flex: none;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
  position: relative;
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.round:hover {
  transform: translateY(-2px);
}
.round-oil:hover {
  background: #fef3c7;
  border-color: rgba(245, 158, 11, 0.45);
}
.round-search-mobile {
  display: none;
}
.round .pip {
  position: absolute;
  top: 10px;
  right: 11px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f08a1c;
  border: 2px solid var(--jk-pill-bg);
}

.who {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 5px 14px 5px 5px;
  border-radius: 99px;
  background: var(--jk-pill-bg);
  color: var(--jk-ink);
  border: 1px solid var(--jk-line);
  text-decoration: none;
  flex: none;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.who:hover {
  transform: translateY(-2px);
}
.who .av {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #0f2e2a;
  color: #fbbf24;
  font-size: 12px;
  font-weight: 800;
}
.who-name {
  font-size: 13.5px;
  font-weight: 700;
}

.notif-pop {
  position: absolute;
  right: 0;
  top: 52px;
  width: 300px;
  z-index: 60;
  border-radius: 22px;
  background: var(--jk-tile-solid);
  border: 1px solid var(--jk-line-strong);
  box-shadow: 0 24px 48px -18px rgba(11, 31, 28, 0.4);
  padding: 16px;
}
.notif-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 800;
  color: var(--jk-ink);
  margin-bottom: 8px;
}
.notif-head button {
  font-size: 11px;
  color: #14b8a6;
  cursor: pointer;
}
.notif-item {
  font-size: 12px;
  line-height: 1.5;
  color: var(--jk-ink-2);
  margin-top: 6px;
}

.frame-main {
  flex: 1;
  min-width: 0;
}

.frame-foot {
  margin-top: 28px;
  padding-top: 16px;
  padding-right: 4.5rem;
  border-top: 1px solid var(--jk-line);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--jk-ink-3);
}
.frame-foot strong {
  color: var(--jk-ink);
}
.foot-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 99px;
  border: 1px solid var(--jk-line);
  background: var(--jk-tile-soft);
  padding: 4px 12px;
  font-family: "JetBrains Mono", monospace;
  font-size: 10.5px;
  color: var(--jk-ink-2);
}
.foot-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #14b8a6;
}

/* MOBILE TABBAR */
.tabbar {
  position: fixed;
  left: 50%;
  bottom: 12px;
  z-index: 80;
  transform: translateX(-50%);
  display: none;
  gap: 2px;
  padding: 6px;
  border-radius: 30px;
  background: rgba(11, 31, 28, 0.92);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: 0 18px 40px -14px rgba(11, 31, 28, 0.65);
}
.tab-link {
  width: 60px;
  height: 50px;
  border-radius: 24px;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 2px;
  text-decoration: none;
  font-size: 10px;
  font-weight: 700;
  color: rgba(243, 245, 239, 0.7);
  border: 0;
  background: transparent;
  cursor: pointer;
}
.tab-link.active {
  background: #c6f432;
  color: #1a2e05;
}

@media (max-width: 1080px) {
  .top .search {
    display: none;
  }
  .round-search-mobile {
    display: grid;
    margin-left: auto;
  }
}

@media (max-width: 760px) {
  .d-wrap {
    padding: 10px 10px 88px;
  }
  .app-frame {
    display: block;
    border-radius: 28px;
    padding: 20px 14px 16px;
  }
  .rail {
    display: none;
  }
  .mobile-logo {
    display: block;
  }
  .top {
    gap: 7px;
  }
  .round {
    width: 38px;
    height: 38px;
  }
  .who {
    padding: 4px;
  }
  .who .av {
    width: 30px;
    height: 30px;
  }
  .who-name {
    display: none;
  }
  .tabbar {
    display: flex;
  }
}
</style>
