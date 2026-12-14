<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import AppIcon from "../components/AppIcon.vue";
import AdminOverview from "../components/admin/AdminOverview.vue";
import AdminDeposits from "../components/admin/AdminDeposits.vue";
import AdminPayouts from "../components/admin/AdminPayouts.vue";
import AdminVouchers from "../components/admin/AdminVouchers.vue";
import AdminSettings from "../components/admin/AdminSettings.vue";
import AdminMasterData from "../components/admin/AdminMasterData.vue";
import AdminUsers from "../components/admin/AdminUsers.vue";
import "../components/admin/admin.css";

const TABS = [
  { key: "beranda", label: "Beranda", component: AdminOverview },
  { key: "setoran", label: "Setoran", component: AdminDeposits },
  { key: "penarikan", label: "Penarikan", component: AdminPayouts },
  { key: "voucher", label: "Voucher", component: AdminVouchers },
  { key: "pengaturan", label: "Pengaturan", component: AdminSettings },
  { key: "master", label: "Data master", component: AdminMasterData },
  { key: "pengguna", label: "Pengguna & audit", component: AdminUsers },
] as const;

const route = useRoute();
const router = useRouter();
const active = computed(() => TABS.find((t) => t.key === route.query.tab) ?? TABS[0]);

function go(tab: string) {
  router.replace({ query: { ...route.query, tab } });
}
</script>

<template>
  <div class="py-2">
    <header class="mb-5 flex items-center gap-3">
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--jk-tile-solid)] shadow-xs ring-1 ring-[var(--jk-line)]">
        <AppIcon name="admin" :size="30" alt="Admin" />
      </div>
      <div>
        <h1 class="text-2xl font-extrabold text-[var(--jk-ink)]">Admin</h1>
        <p class="text-xs text-[var(--jk-ink-3)]">Pantau bisnis, proses transaksi, dan atur parameter JelantahKu.</p>
      </div>
    </header>

    <nav class="adm-tabs mb-5" aria-label="Bagian admin">
      <button
        v-for="t in TABS"
        :key="t.key"
        type="button"
        :aria-current="active.key === t.key ? 'page' : undefined"
        @click="go(t.key)"
      >
        {{ t.label }}
      </button>
    </nav>

    <KeepAlive>
      <component :is="active.component" :key="active.key" @go="go" />
    </KeepAlive>
  </div>
</template>

<style scoped>
.adm-tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  padding: 4px;
  border-radius: 999px;
  background: var(--jk-tile-soft);
  border: 1px solid var(--jk-line);
  scrollbar-width: none;
}
.adm-tabs button {
  flex: 0 0 auto;
  min-height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  border: 0;
  background: transparent;
  font-size: 13px;
  font-weight: 700;
  color: var(--jk-ink-2);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}
.adm-tabs button:hover {
  color: var(--jk-ink);
}
.adm-tabs button[aria-current="page"] {
  background: var(--jk-rail-active-bg);
  color: var(--jk-rail-active-fg);
}
</style>
