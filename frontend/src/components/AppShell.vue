<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import {
  Home,
  LayoutDashboard,
  Plus,
  Wallet,
  ShoppingBag,
  Trophy,
  UtensilsCrossed,
  Truck,
  Factory,
  Sliders,
  UserRound,
  LogOut,
  LogIn,
  Sparkles,
  Search,
  Sun,
  Moon,
  Download,
  Bell,
  UsersRound,
  LayoutGrid,
  X,
} from "lucide-vue-next";

const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();
const showNotif = ref(false);

type RailItem = { label: string; to: string; icon: any };

// Akun staf (kurir/admin) yang dibuat Admin tidak punya dompet penyetor.
const hasWallet = computed(() => auth.is("household") || auth.is("umkm"));
const staffTab = computed(() =>
  auth.is("admin") ? { to: "/admin", label: "Admin", icon: Sliders }
  : auth.is("courier") ? { to: "/kurir", label: "Tugas", icon: Truck }
  : auth.is("facility") ? { to: "/fasilitas", label: "Fasilitas", icon: Factory }
  : null
);

const railItems = computed<RailItem[]>(() => {
  if (!auth.isAuthenticated) {
    return [
      { label: "Beranda", to: "/", icon: Home },
      { label: "Katalog poin", to: "/katalog", icon: ShoppingBag },
      { label: "Peringkat", to: "/leaderboard", icon: Trophy },
      { label: "Profil Tim", to: "/tim", icon: UsersRound },
      { label: "Masuk & Daftar", to: "/masuk", icon: LogIn },
    ];
  }
  const items: RailItem[] = [
    { label: "Beranda", to: "/", icon: Home },
    { label: "Ringkasan tangki", to: "/dashboard", icon: LayoutDashboard },
    { label: "Katalog poin", to: "/katalog", icon: ShoppingBag },
    { label: "Peringkat", to: "/leaderboard", icon: Trophy },
  ];
  if (hasWallet.value) {
    items.splice(2, 0,
      { label: "Setor baru", to: "/setor/baru", icon: Plus },
      { label: "Dompet", to: "/dompet", icon: Wallet });
  }
  if (auth.is("umkm")) items.push({ label: "Usaha & Badge", to: "/usaha", icon: UtensilsCrossed });
  // Admin memegang semua peran operasional, jadi ikut melihat panel kurir & fasilitas.
  if (auth.is("courier") || auth.is("admin")) items.push({ label: "Tugas kurir", to: "/kurir", icon: Truck });
  if (auth.is("facility") || auth.is("admin")) items.push({ label: "Fasilitas & tanki", to: "/fasilitas", icon: Factory });
  if (auth.is("admin")) items.push({ label: "Admin", to: "/admin", icon: Sliders });
  items.push({ label: "Profil Tim", to: "/tim", icon: UsersRound });
  return items;
});

// ---- Menu lengkap untuk ponsel ----
// Di ponsel menu samping disembunyikan dan bilah bawah hanya muat beberapa tombol,
// jadi halaman lain (Katalog, Peringkat, Profil Tim, ...) dibuka lewat lembar "Menu".
const showMenu = ref(false);
const menuItems = computed(() => railItems.value);
watch(() => route.fullPath, () => (showMenu.value = false));
function onMenuKey(e: KeyboardEvent) {
  if (e.key === "Escape") showMenu.value = false;
}
watch(showMenu, (open) => {
  if (open) window.addEventListener("keydown", onMenuKey);
  else window.removeEventListener("keydown", onMenuKey);
});

function isActive(to: string) {
  if (to === "/") return route.path === "/";
  return route.path === to || route.path.startsWith(to + "/");
}

function openCommandPalette(query = "") {
  window.dispatchEvent(new CustomEvent("open-command-palette", { detail: { query } }));
}

// Halaman yang memfilter isinya langsung dari kotak pencarian atas.
const FILTERABLE = ["/katalog", "/leaderboard"];
// Ringkasan tangki tidak memakai pencarian, jadi kolomnya disembunyikan di sana.
const showSearch = computed(() => route.path !== "/dashboard");
const pageFilters = computed(() => FILTERABLE.some((p) => route.path === p || route.path.startsWith(p + "/")));

// Di halaman lain, ketikan langsung dibawa ke pencarian menu agar tetap ada hasilnya.
function onSearchInput() {
  if (pageFilters.value || !ui.searchQuery.trim()) return;
  const q = ui.searchQuery;
  ui.searchQuery = "";
  openCommandPalette(q);
}

// Enter: di halaman yang menyaring isinya, hasil sudah tampil; di halaman lain buka pencarian menu.
function onSearchEnter() {
  if (!pageFilters.value) openCommandPalette(ui.searchQuery);
}

// Kata kunci tidak ikut terbawa ke halaman berikutnya.
watch(() => route.path, () => {
  ui.searchQuery = "";
});

async function logout() {
  showNotif.value = false;
  await auth.logout();
  router.push("/");
}
</script>

<template>
  <div class="d-wrap">
    <div class="app-frame">
      <!-- LEFT 56px ICON RAIL (Consistent on ALL Pages including Home & Login) -->
      <nav class="rail" aria-label="Navigasi utama">
        <router-link to="/" class="rail-logo" aria-label="Beranda JelantahKu">
          <img src="/images/logo-hijau.png" alt="JelantahKu" />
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
            v-if="auth.isAuthenticated && route.path === '/dashboard'"
            type="button"
            class="rail-link"
            aria-label="Unduh atau lihat laporan"
            @click="ui.triggerCertOrReport()"
          >
            <Download class="rail-ic" />
            <span class="tip">Unduh Sertifikat / Laporan</span>
          </button>

          <div class="relative">
            <button type="button" class="rail-link" aria-label="Notifikasi" @click="showNotif = !showNotif">
              <Bell class="rail-ic" />
              <span class="pip"></span>
              <span class="tip">Notifikasi</span>
            </button>
            <div v-if="showNotif" class="notif-pop">
              <div class="notif-head">
                <span>Status Ekosistem</span>
                <button type="button" @click="showNotif = false">Tutup</button>
              </div>
              <p class="notif-item">• Wilayah layanan Kota Padang aktif (Air Tawar Barat, Purus, Lolong, Jati).</p>
              <p class="notif-item">• Tarif resmi jelantah mulai Rp5.000/L + Green Points.</p>
              <p class="notif-item">• Gunakan ikon Bulan/Matahari untuk mengganti mode terang atau gelap.</p>
            </div>
          </div>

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
        <!-- SEARCH (the only thing kept from the old top header) -->
        <div v-if="showSearch" class="search">
          <Search class="h-4 w-4 shrink-0 opacity-65" />
          <input
            v-model="ui.searchQuery"
            type="text"
            placeholder="Cari setoran, batch…"
            aria-label="Cari setoran, menu, atau batch"
            @input="onSearchInput"
            @keydown.enter="onSearchEnter"
          />
          <button type="button" class="kbd-btn" title="Pencarian Cepat (Ctrl+K)" @click="openCommandPalette()">⌘K</button>
        </div>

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
        <template v-if="hasWallet">
          <router-link to="/setor/baru" class="tab-link" :class="{ active: isActive('/setor/baru') }">
            <Plus class="h-5 w-5" />
            <span>Setor</span>
          </router-link>
          <router-link to="/dompet" class="tab-link" :class="{ active: isActive('/dompet') }">
            <Wallet class="h-5 w-5" />
            <span>Dompet</span>
          </router-link>
        </template>
        <router-link v-else-if="staffTab" :to="staffTab.to" class="tab-link" :class="{ active: isActive(staffTab.to) }">
          <component :is="staffTab.icon" class="h-5 w-5" />
          <span>{{ staffTab.label }}</span>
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
      </template>

      <button
        type="button"
        class="tab-link"
        :class="{ active: showMenu }"
        aria-haspopup="dialog"
        :aria-expanded="showMenu"
        @click="showMenu = !showMenu"
      >
        <LayoutGrid class="h-5 w-5" />
        <span>Menu</span>
      </button>
    </nav>

    <!-- Lembar menu lengkap (ponsel) -->
    <Transition name="menu-sheet">
      <div v-if="showMenu" class="menu-backdrop" @click.self="showMenu = false">
        <div class="menu-sheet" role="dialog" aria-modal="true" aria-label="Menu lengkap">
          <div class="menu-head">
            <strong>Menu</strong>
            <button type="button" class="menu-close" aria-label="Tutup menu" @click="showMenu = false">
              <X class="h-5 w-5" />
            </button>
          </div>
          <div class="menu-grid">
            <router-link
              v-for="item in menuItems"
              :key="item.to"
              :to="item.to"
              class="menu-item"
              :class="{ active: isActive(item.to) }"
            >
              <component :is="item.icon" class="h-5 w-5" />
              <span>{{ item.label }}</span>
            </router-link>
            <button type="button" class="menu-item" @click="ui.toggleTheme()">
              <Sun v-if="ui.theme === 'dark'" class="h-5 w-5" />
              <Moon v-else class="h-5 w-5" />
              <span>{{ ui.theme === "dark" ? "Mode terang" : "Mode gelap" }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.d-wrap {
  padding: 28px;
  min-height: 100vh;
}

.app-frame {
  position: relative;
  max-width: 1440px;
  margin: 0 auto;
  border-radius: 36px;
  padding: 40px 44px 32px 28px;
  background: var(--jk-frame);
  border: 1px solid var(--jk-frame-border);
  box-shadow: var(--jk-frame-shadow);
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 36px;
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
  background: transparent;
  padding: 2px;
  margin-bottom: 14px;
  display: grid;
  place-items: center;
  flex: none;
}
.rail-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
:global(html.dark .rail-logo img) {
  filter: brightness(0) invert(1) opacity(0.92);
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

/* SEARCH */
.search {
  position: relative;
  z-index: 25;
  margin-left: auto;
  margin-right: 20px;
  margin-bottom: 18px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--jk-ink-3);
  font-weight: 600;
  font-size: 13.5px;
  padding: 0 10px 0 15px;
  height: 44px;
  border-radius: 99px;
  width: min(100%, 360px);
  background: var(--jk-search-bg);
  border: 1px solid var(--jk-line);
  transition:
    border-color 0.2s,
    background 0.2s;
}
.search:focus-within {
  background: var(--jk-input-bg);
  border-color: #14b8a6;
}
.search input {
  border: 0;
  background: transparent !important;
  flex: 1;
  font-weight: 600;
  color: var(--jk-ink);
  min-width: 0;
}
.search input:focus {
  outline: none;
}

.kbd-btn {
  border: 0;
  background: var(--jk-tile-soft);
  border-radius: 7px;
  padding: 2px 7px;
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--jk-ink-2);
  cursor: pointer;
}

.rail-link .pip {
  position: absolute;
  top: 9px;
  right: 10px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f08a1c;
  border: 2px solid var(--jk-frame);
}

.notif-pop {
  position: absolute;
  left: 54px;
  bottom: 0;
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
  margin-top: 20px;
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
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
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

/* ---------- Lembar menu (ponsel) ---------- */
.menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 95; /* di atas bilah bawah (80) dan JelaBot (90), di bawah panel lain (120+) */
  display: flex;
  align-items: flex-end;
  padding: 10px 10px 84px;
  background: rgba(11, 31, 28, 0.35);
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
}
.menu-sheet {
  width: 100%;
  padding: 16px 16px 18px;
  border-radius: 26px;
  color: var(--jk-ink);
  background:
    radial-gradient(280px 200px at 100% 0%, rgba(242, 165, 22, 0.22), transparent 70%),
    linear-gradient(160deg, rgba(255, 255, 255, 0.92), rgba(255, 255, 255, 0.8));
  -webkit-backdrop-filter: blur(22px) saturate(170%);
  backdrop-filter: blur(22px) saturate(170%);
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 24px 50px -20px rgba(11, 31, 28, 0.55);
}
:global(html.dark .menu-sheet) {
  background:
    radial-gradient(280px 200px at 100% 0%, rgba(242, 165, 22, 0.14), transparent 70%),
    linear-gradient(160deg, rgba(24, 58, 51, 0.94), rgba(10, 30, 26, 0.88));
  border-color: rgba(127, 209, 190, 0.22);
}
.menu-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 16px;
}
.menu-close {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--jk-line);
  background: transparent;
  color: var(--jk-ink);
  cursor: pointer;
}
.menu-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.menu-item {
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 12px 6px;
  border-radius: 18px;
  border: 1px solid var(--jk-line);
  background: rgba(255, 255, 255, 0.35);
  color: var(--jk-ink);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}
:global(html.dark .menu-item) { background: rgba(255, 255, 255, 0.05); }
.menu-item.active { background: #c6f432; border-color: #c6f432; color: #1a2e05; }
.menu-item:focus-visible, .menu-close:focus-visible { outline: 3px solid #f2a516; outline-offset: 2px; }
.menu-sheet-enter-active, .menu-sheet-leave-active { transition: opacity 0.2s ease; }
.menu-sheet-enter-active .menu-sheet, .menu-sheet-leave-active .menu-sheet { transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1); }
.menu-sheet-enter-from, .menu-sheet-leave-to { opacity: 0; }
.menu-sheet-enter-from .menu-sheet, .menu-sheet-leave-to .menu-sheet { transform: translateY(24px); }
@media (min-width: 761px) { .menu-backdrop { display: none; } }
@media (max-width: 400px) { .tab-link { width: 54px; } }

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
  .search {
    width: calc(100% - 20px);
    margin-left: auto;
    margin-right: auto;
  }
  .tabbar {
    display: flex;
  }
}
</style>
