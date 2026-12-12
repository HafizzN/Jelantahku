<script setup lang="ts">
import { onMounted, ref } from "vue";
import { apiFetch } from "../../lib/api";
import { useToastStore } from "../../stores/toast";
import { rupiah, send, STATUS_LABEL, tanggal, useAdminData } from "./useAdmin";

const toast = useToastStore();
const { data, error, busy, load, run } = useAdminData<any>(() => "/admin/vouchers");
onMounted(load);

const code = ref("");
const checked = ref<any>(null);
const checking = ref(false);

async function validate(confirmUse: boolean) {
  if (!code.value.trim()) return;
  checking.value = true;
  try {
    const res = await apiFetch<any>("/vouchers/validate", {
      method: "POST",
      body: JSON.stringify({ tokenOrCode: code.value.trim(), confirmUse }),
    });
    checked.value = res;
    toast.show(confirmUse ? "Voucher ditandai terpakai" : "Hasil validasi siap", { detail: res.message });
    if (confirmUse) {
      code.value = "";
      load();
    }
  } catch (e: any) {
    checked.value = { outcome: "error", message: e?.message };
    toast.show("Voucher tidak valid", { detail: e?.message, variant: "warning", duration: 5000 });
  } finally {
    checking.value = false;
  }
}

function paySettlement(id: string) {
  const ref_ = window.prompt("Nomor referensi transfer ke mitra:", `STL-${Date.now()}`);
  if (!ref_) return;
  run(() => send(`/merchant/settlements/${id}/pay`, "POST", { paymentRef: ref_ }), "Tagihan mitra ditandai dibayar");
}
</script>

<template>
  <div class="adm-grid">
    <div class="adm-grid two">
      <section class="adm-card">
        <h2>Validasi voucher</h2>
        <p class="adm-sub">Tempel token QR atau kode voucher yang ditunjukkan pelanggan di toko mitra.</p>
        <form class="adm-form" @submit.prevent="validate(false)">
          <input v-model="code" class="adm-input" placeholder="v1.xxxx… atau ID voucher" aria-label="Token atau kode voucher" />
          <div class="flex flex-wrap gap-2">
            <button type="submit" class="btn-forest adm-btn" :disabled="checking || !code.trim()">Cek validitas</button>
            <button type="button" class="btn-lime adm-btn" :disabled="checking || !code.trim()" @click="validate(true)">Tandai terpakai</button>
          </div>
        </form>
        <p v-if="checked" class="mt-3 adm-note" role="status">
          <span>{{ checked.message || (checked.outcome === "valid" ? "Voucher valid dan siap dipakai." : checked.outcome) }}</span>
        </p>
      </section>

      <section class="adm-card">
        <h2>Tagihan ke mitra</h2>
        <p class="adm-sub">Penggantian nilai voucher yang sudah dipakai di toko mitra.</p>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Mitra</th><th>Periode</th><th class="text-right">Total</th><th></th></tr></thead>
            <tbody>
              <tr v-for="s in data?.settlements || []" :key="s.id">
                <td><b>{{ s.partner_name }}</b></td>
                <td>{{ new Date(s.period_start).toLocaleDateString("id-ID") }} – {{ new Date(s.period_end).toLocaleDateString("id-ID") }}</td>
                <td class="num">{{ rupiah(s.total_idr) }}</td>
                <td>
                  <button v-if="s.status === 'open'" type="button" class="btn-lime adm-btn" :disabled="busy" @click="paySettlement(s.id)">Bayar</button>
                  <span v-else class="adm-badge ok">Dibayar</span>
                </td>
              </tr>
              <tr v-if="data && !data.settlements.length"><td colspan="4" class="adm-empty">Belum ada tagihan mitra.</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <section class="adm-card">
      <h2>Voucher terbaru</h2>
      <p class="adm-sub">50 voucher terakhir yang ditukar penyetor. Kelola daftar reward di tab Data master.</p>
      <p v-if="error" class="adm-note">{{ error }}</p>
      <div class="adm-table-wrap">
        <table class="adm-table">
          <thead><tr><th>Reward</th><th>Penyetor</th><th class="text-right">Poin</th><th>Status</th><th>Terbit</th></tr></thead>
          <tbody>
            <tr v-for="v in data?.vouchers || []" :key="v.id">
              <td><b>{{ v.title }}</b><div class="adm-hint">{{ v.partner_name }}</div></td>
              <td>{{ v.donor_name }}</td>
              <td class="num">{{ v.points_cost }}</td>
              <td><span class="adm-badge" :class="{ ok: v.status === 'used', warn: v.status === 'issued', off: v.status === 'expired' }">{{ STATUS_LABEL[v.status] || v.status }}</span></td>
              <td>{{ tanggal(v.created_at) }}</td>
            </tr>
            <tr v-if="data && !data.vouchers.length"><td colspan="5" class="adm-empty">Belum ada voucher.</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
