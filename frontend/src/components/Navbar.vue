<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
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
  UserRound,
  LogOut,
  Menu,
  X,
  Sparkles,
} from "lucide-vue-next";

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const mobileOpen = ref(false);
const compact = ref(false);

const trackEl = ref<HTMLElement | null>(null);
const linkEls = ref<HTMLElement[]>([]);
const pill = ref({ left: 0, width: 0, visible: false });
const hov = ref({ left: 0, width: 0, visible: false });

const navItems = computed(() => {
  if (!auth.isAuthenticated) {
    return [
      { label: "Beranda", to: "/", icon: Home },
      { label: "Katalog", to: "/katalog", icon: ShoppingBag },
      { label: "Peringkat", to: "/leaderboard", icon: Trophy },
    ];
  }
  const items = [
    { label: "Beranda", to: "/", icon: Home },
    { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
    { label: "Setor", to: "/setor/baru", icon: Droplets },
    { label: "Dompet", to: "/dompet", icon: Wallet },
    { label: "Katalog", to: "/katalog", icon: ShoppingBag },
    { label: "Peringkat", to: "/leaderboard", icon: Trophy },
  ];
  if (auth.actor?.culinary_donor_id) items.push({ label: "Green Badge", to: "/usaha", icon: UtensilsCrossed });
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

function isActive(to: string) {
  return to === "/" ? route.path === "/" : route.path.startsWith(to);
}

const activeIndex = computed(() => navItems.value.findIndex((i) => isActive(i.to)));

function measure(idx: number) {
  const el = linkEls.value[idx];
  if (!el) return null;
  return { left: el.offsetLeft, width: el.offsetWidth };
}

function placePill() {
  const m = measure(activeIndex.value);
  pill.value = m ? { ...m, visible: true } : { left: 0, width: 0, visible: false };
}

function onHover(idx: number) {
  if (idx === activeIndex.value) {
    hov.value.visible = false;
    return;
  }
  const m = measure(idx);
  if (m) hov.value = { ...m, visible: true };
}

function onScroll() {
  compact.value = window.scrollY > 40;
}

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") mobileOpen.value = false;
}

watch([() => route.path, navItems], async () => {
  mobileOpen.value = false;
  await nextTick();
  placePill();
});

onMounted(async () => {
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", placePill);
  window.addEventListener("keydown", onKey);
  onScroll();
  await nextTick();
  placePill();
  // Posisi ulang setelah font Plus Jakarta Sans selesai dimuat (lebar teks berubah)
  (document as any).fonts?.ready?.then(() => placePill());
});

onBeforeUnmount(() => {
  window.removeEventListener("scroll", onScroll);
  window.removeEventListener("resize", placePill);
  window.removeEventListener("keydown", onKey);
});

async function handleLogout() {
  await auth.logout();
  mobileOpen.value = false;
  router.push("/");
}
</script>

<template>
  <header class="dock-wrap" :class="{ compact }">
    <div class="dock">
      <router-link to="/" class="dock-brand" aria-label="JelantahKu Beranda">
        <BrandLogo :size="38" />
      </router-link>

      <nav ref="trackEl" class="dock-track" aria-label="Navigasi" @mouseleave="hov.visible = false">
        <span
          class="dock-hover"
          aria-hidden="true"
          :style="{ width: hov.width + 'px', transform: `translateX(${hov.left}px)`, opacity: hov.visible ? 1 : 0 }"
        ></span>
        <span
          class="dock-pill"
          aria-hidden="true"
          :style="{ width: pill.width + 'px', transform: `translateX(${pill.left}px)`, opacity: pill.visible ? 1 : 0 }"
        ></span>
        <router-link
          v-for="(item, i) in navItems"
          :key="item.to"
          :to="item.to"
          :ref="(el: any) => { if (el) linkEls[i] = el.$el }"
          :class="{ active: isActive(item.to) }"
          @mouseenter="onHover(i)"
        >
          <component :is="item.icon" class="i" />
          {{ item.label }}
        </router-link>
      </nav>

      <div class="dock-actions">
        <template v-if="auth.isAuthenticated">
          <router-link to="/akun" class="dock-login" title="Akun saya">
            <span class="av"><UserRound class="h-4 w-4" /></span>
            <span class="lbl">{{ String(auth.actor?.display_name || "").split(" ")[0] }}</span>
          </router-link>
          <button type="button" class="icon-btn" title="Keluar" aria-label="Keluar" @click="handleLogout">
            <LogOut class="h-4 w-4" />
          </button>
          <router-link to="/setor/baru" class="dock-cta">
            <Droplets class="h-4 w-4" />
            <span class="cta-text">Setor jelantah</span>
          </router-link>
        </template>
        <template v-else>
          <router-link to="/masuk" class="dock-login">
            <span class="av"><UserRound class="h-4 w-4" /></span>
            <span class="lbl">Masuk</span>
          </router-link>
          <router-link to="/masuk" class="dock-cta">
            <Sparkles class="h-4 w-4" />
            <span class="cta-text">Daftar</span>
          </router-link>
        </template>

        <button
          type="button"
          class="icon-btn menu-toggle"
          :aria-expanded="mobileOpen"
          :aria-label="mobileOpen ? 'Tutup menu' : 'Buka menu'"
          @click="mobileOpen = !mobileOpen"
        >
          <X v-if="mobileOpen" class="h-4 w-4" />
          <Menu v-else class="h-4 w-4" />
        </button>
      </div>
    </div>

    <nav v-if="mobileOpen" class="dock-drawer" aria-label="Menu seluler">
      <router-link
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        :class="{ active: isActive(item.to) }"
        @click="mobileOpen = false"
      >
        <component :is="item.icon" class="i" />
        {{ item.label }}
      </router-link>
    </nav>
  </header>
</template>

<style scoped>
.dock-wrap {
  position: sticky;
  top: 14px;
  z-index: 100;
  padding: 0 16px;
  pointer-events: none;
  --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --ease-ios: cubic-bezier(0.32, 0.72, 0, 1);
}

.dock {
  pointer-events: auto;
  max-width: 1240px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 8px 8px 12px;
  border-radius: 30px;
  background: linear-gradient(120deg, rgba(250, 243, 221, 0.82), rgba(255, 255, 255, 0.78) 50%, rgba(250, 243, 221, 0.82));
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow:
    0 18px 42px -16px rgba(20, 34, 26, 0.28),
    inset 0 1px 0 rgba(255, 255, 255, 0.95);
  transition:
    max-width 0.6s var(--ease-ios),
    padding 0.5s var(--ease-ios),
    box-shadow 0.4s;
  animation: dockIn 0.9s var(--ease-ios) both;
}
@keyframes dockIn {
  from {
    opacity: 0;
    transform: translateY(-24px) scale(0.94);
  }
}
.dock-wrap.compact .dock {
  max-width: 1120px;
  padding-block: 6px;
  box-shadow:
    0 22px 50px -18px rgba(20, 34, 26, 0.38),
    inset 0 1px 0 rgba(255, 255, 255, 0.95);
}

.dock-track {
  position: relative;
  display: flex;
  gap: 2px;
  margin: 0 auto;
  padding: 5px;
  border-radius: 99px;
  background: rgba(250, 243, 221, 0.7);
  border: 1px solid rgba(200, 213, 185, 0.9);
  box-shadow: inset 0 2px 6px rgba(20, 34, 26, 0.07);
}
.dock-track a {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 14px;
  border-radius: 99px;
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 600;
  color: rgba(20, 34, 26, 0.78);
  white-space: nowrap;
  transition: color 0.3s var(--ease-ios);
}
.dock-track a .i {
  width: 16px;
  height: 16px;
  color: #4a7c59;
  transition:
    transform 0.35s var(--spring),
    color 0.3s;
}
.dock-track a:hover .i {
  transform: scale(1.18) rotate(-6deg);
}
.dock-track a.active {
  color: #faf3dd;
  font-weight: 700;
}
.dock-track a.active .i {
  color: #fbbf24;
}

.dock-pill {
  position: absolute;
  z-index: 0;
  top: 5px;
  left: 5px;
  height: 38px;
  border-radius: 99px;
  background: linear-gradient(110deg, #14221a, #2f5a3e 55%, #4a7c59);
  box-shadow:
    0 8px 18px -6px rgba(20, 34, 26, 0.6),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  transition:
    transform 0.55s var(--spring),
    width 0.55s var(--spring),
    opacity 0.3s;
}
.dock-hover {
  position: absolute;
  z-index: 0;
  top: 5px;
  left: 5px;
  height: 38px;
  border-radius: 99px;
  background: rgba(143, 192, 169, 0.4);
  transition:
    transform 0.4s var(--ease-ios),
    width 0.4s var(--ease-ios),
    opacity 0.25s;
  pointer-events: none;
}

.dock-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.dock-login {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 16px 0 6px;
  border-radius: 99px;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.85);
  background: rgba(255, 255, 255, 0.85);
  font-weight: 700;
  font-size: 13.5px;
  color: #14221a;
  text-decoration: none;
  transition:
    transform 0.3s var(--spring),
    border-color 0.2s,
    background 0.2s;
}
.dock-login .av {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #faf3dd;
  background: linear-gradient(135deg, #4a7c59, #68b0ab);
}
.dock-login:hover {
  border-color: #4a7c59;
  background: #fff;
  transform: translateY(-1px);
}
.dock-login:active {
  transform: scale(0.95);
}

.dock-cta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 44px;
  padding: 0 18px;
  border-radius: 99px;
  font-weight: 700;
  font-size: 13.5px;
  text-decoration: none;
  white-space: nowrap;
  color: #faf3dd;
  background: linear-gradient(135deg, #14221a, #2f5a3e);
  box-shadow: 0 10px 22px -8px rgba(20, 34, 26, 0.55);
  transition:
    transform 0.3s var(--spring),
    box-shadow 0.3s;
}
.dock-cta svg {
  color: #fbbf24;
}
.dock-cta:hover {
  transform: translateY(-2px) scale(1.03);
  box-shadow: 0 16px 28px -8px rgba(20, 34, 26, 0.6);
}
.dock-cta:active {
  transform: scale(0.96);
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  cursor: pointer;
  color: #14221a;
  border: 1px solid rgba(255, 255, 255, 0.85);
  background: rgba(255, 255, 255, 0.85);
  transition:
    transform 0.3s var(--spring),
    background 0.2s,
    color 0.2s;
}
.icon-btn:hover {
  background: #fff;
  color: #9f1239;
  transform: translateY(-1px);
}
.menu-toggle {
  display: none;
}
.menu-toggle:hover {
  color: #14221a;
}

.dock-drawer {
  pointer-events: auto;
  max-width: 1240px;
  margin: 10px auto 0;
  padding: 12px;
  border-radius: 26px;
  background: rgba(250, 243, 221, 0.93);
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 24px 50px -20px rgba(20, 34, 26, 0.35);
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  transform-origin: top center;
  animation: drawerIn 0.45s var(--spring) both;
}
.dock-drawer a {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 14px;
  border-radius: 16px;
  text-decoration: none;
  font-weight: 700;
  font-size: 14px;
  color: #14221a;
  background: rgba(255, 255, 255, 0.8);
  border: 1px solid rgba(200, 213, 185, 0.9);
}
.dock-drawer a .i {
  width: 16px;
  height: 16px;
  color: #4a7c59;
}
.dock-drawer a.active {
  background: linear-gradient(110deg, #14221a, #2f5a3e);
  color: #faf3dd;
}
.dock-drawer a.active .i {
  color: #fbbf24;
}
@keyframes drawerIn {
  from {
    opacity: 0;
    transform: translateY(-10px) scale(0.96);
  }
}

@media (max-width: 1180px) {
  .dock-track {
    display: none;
  }
  .menu-toggle {
    display: grid;
  }
}
@media (max-width: 640px) {
  .dock-cta .cta-text,
  .dock-login .lbl {
    display: none;
  }
  .dock-login {
    padding: 0 6px;
  }
  .dock-cta {
    padding: 0 14px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dock {
    animation: none;
  }
}
</style>
