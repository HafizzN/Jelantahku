<script setup lang="ts">
import { onMounted, ref } from "vue";
import { apiFetch } from "../../lib/api";
import { angka, rupiah, send, STATUS_LABEL, tanggal, useAdminData } from "./useAdmin";

const DEPOSIT_STATUSES = ["requested", "assigned", "en_route", "awaiting_approval", "credited", "cancelled", "failed", "rejected"];
const status = ref("");
const q = ref("");
const collectors = ref<{ id: string; display_name: string }[]>([]);
const assignMap = ref<Record<string, string>>({});

const { data, loading, error, busy, load, run } = useAdminData<{ deposits: any[] }>(
  () => `/admin/deposits?status=${encodeURIComponent(status.value)}&q=${encodeURIComponent(q.value)}&limit=100`
);

onMounted(async () => {
  load();
  try {
    const ov = await apiFetch<any>("/ops/overview");
    collectors.value = ov.collectors || [];
  } catch {
    collectors.value = [];
  }
});

let timer: ReturnType<typeof setTimeout> | undefined;
function onSearch() {
  clearTimeout(timer);
  timer = setTimeout(load, 300);
}

function assign(id: string) {
  const collectorId = assignMap.value[id];
  if (!collectorId) return;
  run(() => send(`/deposits/${id}/assign`, "POST", { collectorId }), "Kurir ditugaskan");
}
</script>

<template>
  <section class="adm-card">
    <h2>Semua transaksi setoran</h2>
    <p class="adm-sub">Setoran rumah tangga dan UMKM. Harga per liter terkunci saat setoran dipesan.</p>

    <div class="adm-toolbar">
      <input v-model="q" class="adm-input" type="search" placeholder="Cari penyetor atau titik…" aria-label="Cari setoran" @input="onSearch" />
      <select v-model="status" class="adm-input" style="flex: 0 0 200px" aria-label="Filter status" @change="load">
        <option value="">Semua status</option>
        <option v-for="key in DEPOSIT_STATUSES" :key="key" :value="key">{{ STATUS_LABEL[key] }}</option>
      </select>
    </div>

    <p v-if="error" class="adm-note">{{ error }}</p>
    <div class="adm-table-wrap">
      <table class="adm-table">
        <thead>
          <tr><th>Penyetor</th><th>Titik</th><th>Status</th><th class="text-right">Liter</th><th class="text-right">Harga/L</th><th>Kurir</th></tr>
        </thead>
        <tbody>
          <tr v-for="d in data?.deposits || []" :key="d.id">
            <td>
              <b>{{ d.donor_name }}</b>
              <div class="adm-hint">{{ d.donor_kind === "umkm" ? "UMKM" : "Rumah Tangga" }} · {{ tanggal(d.created_at) }}</div>
            </td>
            <td>{{ d.zone_name }}</td>
            <td><span class="adm-badge" :class="{ ok: d.status === 'credited', warn: d.status === 'requested', off: ['cancelled','failed','rejected'].includes(d.status) }">{{ STATUS_LABEL[d.status] || d.status }}</span></td>
            <td class="num">
              <template v-if="d.accepted_l != null">{{ angka(d.accepted_l, 1) }} L</template>
              <template v-else>~{{ angka(d.estimated_l, 1) }} L</template>
            </td>
            <td class="num">{{ rupiah(d.cash_per_l) }}</td>
            <td>
              <div v-if="d.status === 'requested'" class="flex gap-1.5">
                <select v-model="assignMap[d.id]" class="adm-input" style="min-width: 140px" :aria-label="`Pilih kurir untuk ${d.donor_name}`">
                  <option value="" disabled>Pilih kurir…</option>
                  <option v-for="c in collectors" :key="c.id" :value="c.id">{{ c.display_name }}</option>
                </select>
                <button type="button" class="btn-lime adm-btn" :disabled="busy || !assignMap[d.id]" @click="assign(d.id)">Tugaskan</button>
              </div>
              <span v-else>{{ d.collector_name || "-" }}</span>
            </td>
          </tr>
          <tr v-if="!loading && !(data?.deposits || []).length"><td colspan="6" class="adm-empty">Tidak ada setoran yang cocok.</td></tr>
          <tr v-if="loading && !data"><td colspan="6" class="adm-empty">Memuat…</td></tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
