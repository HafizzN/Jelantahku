<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AppIcon from "../components/AppIcon.vue";
import { PlusCircle, CheckCircle2, XCircle, MapPin } from "lucide-vue-next";

const auth = useAuthStore();
const options = ref<any>({ zones: [], rates: [], slots: [] });
const deposits = ref<any[]>([]);
const selectedZoneId = ref("");
const selectedSlotId = ref("");
const estimatedL = ref(5);
const addressPrivate = ref("");
const asCulinary = ref(false);
const message = ref("");
const error = ref("");
const busy = ref(false);

const filteredSlots = computed(() =>
  options.value.slots.filter((s: any) => s.zone_id === selectedZoneId.value && s.available > 0)
);
const activeRate = computed(() =>
  options.value.rates.find((r: any) => r.zone_id === selectedZoneId.value)
);

async function loadAll() {
  const [optRes, depRes] = await Promise.all([apiFetch("/booking/options"), apiFetch("/deposits")]);
  options.value = optRes;
  deposits.value = depRes.deposits || [];
  if (!selectedZoneId.value && optRes.zones?.length) selectedZoneId.value = optRes.zones[0].id;
}

async function submitDeposit() {
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    await apiFetch("/deposits", {
      method: "POST",
      body: JSON.stringify({
        slotId: selectedSlotId.value,
        estimatedL: estimatedL.value,
        addressPrivate: addressPrivate.value,
        asCulinary: asCulinary.value,
        expectedCashPerL: activeRate.value?.cash_per_l,
        expectedPointsPerL: activeRate.value?.points_per_l,
      }),
    });
    message.value = "Penjemputan berhasil dipesan! Slot Anda telah dikunci.";
    addressPrivate.value = "";
    await loadAll();
  } catch (err: any) {
    error.value = err?.message || "Gagal memesan penjemputan";
  } finally {
    busy.value = false;
  }
}

async function approve(id: string) {
  busy.value = true;
  error.value = "";
  try {
    await apiFetch(`/deposits/${id}/approve`, { method: "POST" });
    message.value = "Setoran disetujui & saldo + Green Points berhasil dikreditkan!";
    await loadAll();
  } catch (err: any) {
    error.value = err?.message || "Gagal menyetujui setoran";
  } finally {
    busy.value = false;
  }
}

async function cancel(id: string) {
  busy.value = true;
  error.value = "";
  try {
    await apiFetch(`/deposits/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason: "Dibatalkan oleh penyetor" }),
    });
    message.value = "Setoran berhasil dibatalkan.";
    await loadAll();
  } catch (err: any) {
    error.value = err?.message || "Gagal membatalkan setoran";
  } finally {
    busy.value = false;
  }
}

onMounted(loadAll);
</script>

<template>
  <div class="mx-auto max-w-[1280px] px-6 py-8 md:px-10">
    <div class="animate-enter mb-6 flex items-center gap-3.5">
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80">
        <AppIcon name="donation" :size="30" />
      </div>
      <div>
        <h1 class="text-2xl font-extrabold text-[#0e0f0c]">Pesan Penjemputan Minyak Jelantah</h1>
        <p class="mt-0.5 text-sm text-slate-600">Pilih wilayah layanan, cek tarif berlaku, dan kunci slot penjemputan Anda.</p>
      </div>
    </div>

    <div v-if="message" class="mb-4 rounded-2xl border border-[#82eb34] bg-[#def7cd] p-3.5 text-xs font-bold text-[#123802]">{{ message }}</div>
    <div v-if="error" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">{{ error }}</div>

    <div class="grid gap-6 lg:grid-cols-12">
      <form @submit.prevent="submitDeposit" class="wise-card animate-enter rounded-[32px] p-6 space-y-4 lg:col-span-5">
        <div v-if="auth.actor?.culinary_donor_id" class="flex items-center gap-2 rounded-2xl bg-[#def7cd] p-3">
          <input id="cul" v-model="asCulinary" type="checkbox" class="accent-[#123802]" />
          <label for="cul" class="text-xs font-bold text-[#123802] cursor-pointer">Setor atas nama UMKM Kuliner</label>
        </div>

        <div>
          <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Wilayah Layanan</label>
          <select v-model="selectedZoneId" @change="selectedSlotId = ''" class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0e0f0c]">
            <option v-for="z in options.zones" :key="z.id" :value="z.id">{{ z.name }}</option>
          </select>
        </div>

        <div v-if="activeRate" class="rounded-2xl bg-[#f4fcf0] border border-[#def7cd] p-3.5 text-xs text-[#123802] space-y-1">
          <div class="font-extrabold">Tarif Berlaku Saat Ini:</div>
          <div>• Rp {{ Number(activeRate.cash_per_l).toLocaleString("id-ID") }} / liter</div>
          <div>• {{ activeRate.points_per_l }} Green Points / liter</div>
          <div>• Minimum setor: {{ activeRate.min_l }} liter</div>
        </div>

        <div>
          <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Estimasi Volume (Liter)</label>
          <input v-model.number="estimatedL" type="number" step="0.5" min="1" required class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0e0f0c]" />
        </div>

        <div>
          <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Pilih Slot Penjemputan</label>
          <select v-model="selectedSlotId" required class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0e0f0c]">
            <option value="" disabled>-- Pilih jadwal tersedia --</option>
            <option v-for="s in filteredSlots" :key="s.id" :value="s.id">
              {{ new Date(s.starts_at).toLocaleString("id-ID") }} (Sisa {{ s.available }} kuota)
            </option>
          </select>
        </div>

        <div>
          <label class="mb-1.5 block text-xs font-bold text-[#0e0f0c]">Alamat Lengkap & Patokan (Privat)</label>
          <textarea v-model="addressPrivate" rows="3" required placeholder="Jl. Khatib Sulaiman No. 12..." class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0e0f0c]"></textarea>
        </div>

        <button type="submit" :disabled="busy" class="btn-lime flex w-full items-center justify-center gap-2 py-3 text-sm cursor-pointer disabled:opacity-50">
          <PlusCircle class="h-4 w-4" />
          {{ busy ? "Memproses..." : "Kunci Slot Penjemputan" }}
        </button>
      </form>

      <div class="wise-card animate-enter stagger-2 rounded-[32px] p-6 lg:col-span-7">
        <h2 class="text-base font-extrabold text-[#0e0f0c] mb-4">Daftar Setoran Anda</h2>
        <div v-if="deposits.length === 0" class="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          Belum ada riwayat setoran.
        </div>
        <div v-else class="space-y-3">
          <div v-for="d in deposits" :key="d.id" class="rounded-2xl border border-slate-200 bg-[#f8fdf5] p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <AppIcon name="water" :size="20" />
                <span class="text-sm font-extrabold text-[#0e0f0c]">{{ d.zone_name }}</span>
                <span class="rounded-full bg-[#def7cd] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#123802]">{{ d.status }}</span>
              </div>
              <span class="font-mono text-xs font-bold text-[#123802]">
                Est. {{ Number(d.estimated_l).toFixed(1) }} L
                <template v-if="d.accepted_l"> · Diterima {{ Number(d.accepted_l).toFixed(1) }} L</template>
              </span>
            </div>
            <div class="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin class="h-3.5 w-3.5 text-slate-400" /> {{ d.address_private }}
            </div>
            <div class="mt-3 flex flex-wrap gap-2">
              <button v-if="d.status === 'awaiting_approval'" @click="approve(d.id)" class="btn-lime flex items-center gap-1 px-4 py-1.5 text-xs cursor-pointer">
                <CheckCircle2 class="h-3.5 w-3.5" /> Setujui & Kreditkan
              </button>
              <button v-if="['requested', 'assigned'].includes(d.status)" @click="cancel(d.id)" class="flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-800 cursor-pointer">
                <XCircle class="h-3.5 w-3.5" /> Batalkan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
