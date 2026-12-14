import { createRouter, createWebHistory } from "vue-router";
import HomeView from "../views/HomeView.vue";
import LoginView from "../views/LoginView.vue";
import RoleDashboardView from "../views/RoleDashboardView.vue";
import DepositNewView from "../views/DepositNewView.vue";
import WalletView from "../views/WalletView.vue";
import CatalogView from "../views/CatalogView.vue";
import LeaderboardView from "../views/LeaderboardView.vue";
import RolePanelsView from "../views/RolePanelsView.vue";
import AdminView from "../views/AdminView.vue";
import TimView from "../views/TimView.vue";
import { ProductRole, useAuthStore } from "../stores/auth";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "home", component: HomeView },
    { path: "/masuk", name: "login", component: LoginView },
    { path: "/daftar", redirect: "/masuk" },
    { path: "/dashboard", name: "dashboard", component: RoleDashboardView, meta: { requiresAuth: true } },
    { path: "/setor/baru", name: "deposit-new", component: DepositNewView, meta: { requiresAuth: true, role: ["household", "umkm"] } },
    { path: "/dompet", name: "wallet", component: WalletView, meta: { requiresAuth: true, role: ["household", "umkm"] } },
    { path: "/katalog", name: "catalog", component: CatalogView },
    { path: "/leaderboard", name: "leaderboard", component: LeaderboardView },
    { path: "/tim", name: "team", component: TimView },
    { path: "/usaha", name: "culinary", component: RolePanelsView, meta: { requiresAuth: true, panel: "usaha", role: "umkm" } },
    { path: "/kurir", name: "courier", component: RolePanelsView, meta: { requiresAuth: true, panel: "petugas", role: ["courier", "admin"] } },
    { path: "/fasilitas", name: "facility", component: RolePanelsView, meta: { requiresAuth: true, panel: "fasilitas", role: ["facility", "admin"] } },
    { path: "/admin", name: "admin", component: AdminView, meta: { requiresAuth: true, role: "admin" } },
    { path: "/petugas", redirect: "/kurir" },
    { path: "/operasional", redirect: "/admin" },
    { path: "/merchant", redirect: { path: "/admin", query: { tab: "voucher" } } },
    { path: "/akun", name: "account", component: RolePanelsView, meta: { requiresAuth: true, panel: "akun" } },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
  scrollBehavior() {
    return { top: 0, behavior: "smooth" };
  },
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.initialized) {
    await auth.fetchMe();
  }
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: "login" };
  }
  // Yang sudah login tidak perlu melihat halaman masuk/daftar lagi; keluar dulu untuk ganti akun.
  if (to.name === "login" && auth.isAuthenticated) {
    return { name: "dashboard" };
  }
  const role = to.meta.role as ProductRole | ProductRole[] | undefined;
  const allowed = role === undefined ? [] : Array.isArray(role) ? role : [role];
  if (allowed.length && !allowed.some((r) => auth.is(r))) {
    return { name: "dashboard" };
  }
});
