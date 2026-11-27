import { createRouter, createWebHistory } from "vue-router";
import HomeView from "../views/HomeView.vue";
import LoginView from "../views/LoginView.vue";
import RoleDashboardView from "../views/RoleDashboardView.vue";
import DepositNewView from "../views/DepositNewView.vue";
import WalletView from "../views/WalletView.vue";
import CatalogView from "../views/CatalogView.vue";
import LeaderboardView from "../views/LeaderboardView.vue";
import RolePanelsView from "../views/RolePanelsView.vue";
import { useAuthStore } from "../stores/auth";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "home", component: HomeView },
    { path: "/masuk", name: "login", component: LoginView },
    { path: "/daftar", redirect: "/masuk" },
    { path: "/dashboard", name: "dashboard", component: RoleDashboardView, meta: { requiresAuth: true } },
    { path: "/setor/baru", name: "deposit-new", component: DepositNewView, meta: { requiresAuth: true } },
    { path: "/dompet", name: "wallet", component: WalletView, meta: { requiresAuth: true } },
    { path: "/katalog", name: "catalog", component: CatalogView },
    { path: "/leaderboard", name: "leaderboard", component: LeaderboardView },
    { path: "/usaha", name: "culinary", component: RolePanelsView, meta: { requiresAuth: true, panel: "usaha" } },
    { path: "/petugas", name: "collector", component: RolePanelsView, meta: { requiresAuth: true, panel: "petugas" } },
    { path: "/merchant", name: "merchant", component: RolePanelsView, meta: { requiresAuth: true, panel: "merchant" } },
    { path: "/fasilitas", name: "facility", component: RolePanelsView, meta: { requiresAuth: true, panel: "fasilitas" } },
    { path: "/operasional", name: "ops", component: RolePanelsView, meta: { requiresAuth: true, panel: "operasional" } },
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
});
