<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { Download } from "lucide-vue-next";
import { apiFetch } from "../../lib/api";
import { angka, rupiah, STATUS_LABEL, tanggal } from "./useAdmin";

const emit = defineEmits<{ (e: "go", tab: string): void }>();

const overview = ref<any>(null);
const margin = ref<any>(null);
const error = ref("");

onMounted(async () => {
  try {
    [overview.value, margin.value] = await Promise.all([
      apiFetch("/ops/overview"),
      apiFetch("/admin/margin"),
    ]);
  } catch (e: any) {
    error.value = e?.message || "Gagal memuat ringkasan";
  }
});

const ACTIVE = ["requested", "assigned", "en_route", "awaiting_approval"];
const activeDeposits = computed(() => (overview.value?.deposits || []).filter((d: any) => ACTIVE.includes(d.status)));
const unassigned = computed(() => activeDeposits.value.filter((d: any) => d.status === "requested").length);
const pendingPayouts = computed(() =>
  (overview.value?.payouts || []).filter((p: any) => ["held", "processing", "review"].includes(p.status))
);
const pendingPayoutSum = computed(() => pendingPayouts.value.reduce((s: number, p: any) => s + Number(p.amount), 0));
const openSettlements = computed(() => (overview.value?.settlements || []).filter((s: any) => s.status === "open"));
</script>

<template>
  <div class="adm-grid">
    <p v-if="error" class="adm-note">{{ error }}</p>

    <div class="adm-kpis">
      <button type="button" class="adm-kpi text-left cursor-pointer" @click="emit('go', 'setoran')">
        <small>Setoran aktif</small>
        <strong>{{ activeDeposits.length }}</strong>
        <span>{{ unassigned }} belum ada kurir</span>
      </button>
      <button type="button" class="adm-kpi text-left cursor-pointer" @click="emit('go', 'penarikan')">
        <small>Penarikan menunggu</small>
        <strong>{{ pendingPayouts.length }}</strong>
        <span>{{ rupiah(pendingPayoutSum) }}</span>
      </button>
      <div class="adm-kpi">
        <small>Liter diterima 30 hari</small>
        <strong>{{ angka(margin?.litersLast30d, 1) }} L</strong>
        <span>Harga beli rata-rata {{ rupiah(margin?.avgBuyPricePerL) }}/L</span>
      </div>
      <div class="adm-kpi">
        <small>Simulasi margin 30 hari</small>
        <strong>{{ rupiah(margin?.grossMarginIdr) }}</strong>
        <span>Harga jual pabrik {{ rupiah(margin?.factoryPricePerL) }}/L</span>
      </div>
      <button type="button" class="adm-kpi text-left cursor-pointer" @click="emit('go', 'voucher')">
        <small>Tagihan mitra terbuka</small>
        <strong>{{ openSettlements.length }}</strong>
        <span>Penggantian voucher ke mitra</span>
      </button>
    </div>

    <div class="adm-grid two">
      <section class="adm-card">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2>Setoran terbaru</h2>
            <p class="adm-sub">10 transaksi terakhir dari semua penyetor.</p>
          </div>
          <button type="button" class="adm-link" @click="emit('go', 'setoran')">Lihat semua</button>
        </div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Penyetor</th><th>Titik</th><th>Status</th><th class="text-right">Estimasi</th></tr></thead>
            <tbody>
              <tr v-for="d in (overview?.deposits || []).slice(0, 10)" :key="d.id">
                <td><b>{{ d.donor_name }}</b><div class="adm-hint">{{ tanggal(d.created_at) }}</div></td>
                <td>{{ d.zone_name }}</td>
                <td><span class="adm-badge" :class="{ ok: d.status === 'credited', warn: d.status === 'requested' }">{{ STATUS_LABEL[d.status] || d.status }}</span></td>
                <td class="num">{{ angka(d.estimated_l, 1) }} L</td>
              </tr>
              <tr v-if="overview && !overview.deposits.length"><td colspan="4" class="adm-empty">Belum ada setoran.</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="adm-card">
        <h2>Laporan</h2>
        <p class="adm-sub">Unduh rekonsiliasi batch pengiriman dan saldo dompet untuk pembukuan.</p>
        <a href="/api/export?format=csv" target="_blank" rel="noopener" class="btn-lime adm-btn inline-flex items-center gap-1.5">
          <Download class="h-4 w-4" /> Unduh CSV rekonsiliasi
        </a>
        <div class="mt-5 adm-kpis">
          <div class="adm-kpi">
            <small>Titik pengumpulan aktif</small>
            <strong>{{ (overview?.zones || []).filter((z: any) => z.active).length }}</strong>
          </div>
          <div class="adm-kpi">
            <small>Kurir aktif</small>
            <strong>{{ (overview?.collectors || []).length }}</strong>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
