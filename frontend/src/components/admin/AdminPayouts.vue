<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { rupiah, send, STATUS_LABEL, tanggal, useAdminData } from "./useAdmin";

const filter = ref<"pending" | "all">("pending");
// "Menunggu" memakai antrean lengkap; "Semua" cukup 30 terbaru dari ringkasan ops.
const { data, error, busy, load, run } = useAdminData<any>(() =>
  filter.value === "pending" ? "/admin/payouts" : "/ops/overview"
);
onMounted(load);
watch(filter, load);

const payouts = computed(() => data.value?.payouts || []);

function resolve(id: string, outcome: "processing" | "paid" | "failed") {
  const body: Record<string, string> = { outcome };
  if (outcome === "paid") body.externalRef = `TRF-${Date.now()}`;
  if (outcome === "failed") {
    const reason = window.prompt("Alasan penarikan ditolak/gagal:");
    if (!reason) return;
    body.reason = reason;
  }
  const label = { processing: "Penarikan diproses", paid: "Penarikan ditandai dibayar", failed: "Penarikan ditandai gagal; saldo dikembalikan" }[outcome];
  run(() => send(`/payouts/${id}/resolve`, "POST", body), label);
}
</script>

<template>
  <section class="adm-card">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2>Penarikan dana</h2>
        <p class="adm-sub">Proses permintaan pencairan saldo penyetor ke rekening/e-wallet.</p>
      </div>
      <div class="adm-seg" role="group" aria-label="Filter penarikan">
        <button type="button" :aria-pressed="filter === 'pending'" @click="filter = 'pending'">Menunggu</button>
        <button type="button" :aria-pressed="filter === 'all'" @click="filter = 'all'">Semua</button>
      </div>
    </div>

    <p v-if="error" class="adm-note">{{ error }}</p>
    <div class="adm-table-wrap">
      <table class="adm-table">
        <thead><tr><th>Penyetor</th><th>Tujuan</th><th class="text-right">Nominal</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
          <tr v-for="p in payouts" :key="p.id">
            <td><b>{{ p.donor_name }}</b><div class="adm-hint">{{ tanggal(p.created_at) }}</div></td>
            <td>{{ p.destination_token }}</td>
            <td class="num"><b>{{ rupiah(p.amount) }}</b></td>
            <td><span class="adm-badge" :class="{ ok: p.status === 'paid', warn: p.status === 'held', off: p.status === 'failed' }">{{ STATUS_LABEL[p.status] || p.status }}</span></td>
            <td>
              <div v-if="['held', 'processing', 'review'].includes(p.status)" class="flex flex-wrap gap-1.5">
                <button v-if="p.status === 'held'" type="button" class="btn-forest adm-btn" :disabled="busy" @click="resolve(p.id, 'processing')">Proses</button>
                <button type="button" class="btn-lime adm-btn" :disabled="busy" @click="resolve(p.id, 'paid')">Tandai dibayar</button>
                <button type="button" class="adm-link" :disabled="busy" @click="resolve(p.id, 'failed')">Gagal</button>
              </div>
              <span v-else class="adm-hint">{{ p.external_ref || "-" }}</span>
            </td>
          </tr>
          <tr v-if="data && !payouts.length"><td colspan="5" class="adm-empty">Tidak ada penarikan {{ filter === "pending" ? "yang menunggu" : "" }}.</td></tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
