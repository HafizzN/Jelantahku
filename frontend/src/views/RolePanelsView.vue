<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AppIcon from "../components/AppIcon.vue";
import { CheckCircle2, Download } from "lucide-vue-next";

const route = useRoute();
const auth = useAuthStore();
const panelType = computed(() => String(route.meta.panel || "akun"));

const loading = ref(false);
const msg = ref("");
const err = ref("");
const data = ref<any>(null);

const qrInput = ref("");
const staffEmail = ref("");
const profileName = ref(auth.actor?.display_name || "");
const inspectMap = ref<Record<string, { offered: number; accepted: number }>>({});
const assignMap = ref<Record<string, string>>({});

async function loadPanel() {
  loading.value = true;
  msg.value = "";
  err.value = "";
  try {
    if (panelType.value === "petugas") {
      data.value = await apiFetch("/collector/tasks");
      for (const t of data.value.tasks || []) {
        inspectMap.value[t.id] = { offered: Number(t.estimated_l), accepted: Number(t.estimated_l) };
      }
    } else if (panelType.value === "usaha") {
      data.value = await apiFetch("/culinary");
    } else if (panelType.value === "merchant") {
      data.value = await apiFetch("/merchant/overview");
    } else if (panelType.value === "fasilitas") {
      data.value = await apiFetch("/facility/batches");
    } else if (panelType.value === "operasional") {
      data.value = await apiFetch("/ops/overview");
    } else {
      profileName.value = auth.actor?.display_name || "";
      data.value = { actor: auth.actor };
    }
  } catch (e: any) {
    err.value = e?.message || "Gagal memuat panel";
  } finally {
    loading.value = false;
  }
}

async function runAction(fn: () => Promise<any>, successText: string) {
  msg.value = "";
  err.value = "";
  try {
    await fn();
    msg.value = successText;
    await loadPanel();
  } catch (e: any) {
    err.value = e?.message || "Aksi gagal";
  }
}

onMounted(loadPanel);
watch(panelType, loadPanel);
</script>

<template>
  <div class="mx-auto max-w-[1280px] px-6 py-8 md:px-10">
    <div v-if="msg" class="mb-4 rounded-2xl border border-[#82eb34] bg-[#def7cd] p-3.5 text-xs font-bold text-[#123802]">{{ msg }}</div>
    <div v-if="err" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">{{ err }}</div>

    <!-- PANEL PETUGAS -->
    <template v-if="panelType === 'petugas' && data">
      <div class="mb-6 flex items-center gap-3">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="refugees" :size="30" /></div>
        <div>
          <h1 class="text-2xl font-extrabold text-[#0e0f0c]">Panel Petugas Lapangan</h1>
          <p class="text-xs text-slate-600">Kelola perjalanan penjemputan & catat pengukuran volumetrik di lokasi.</p>
        </div>
      </div>
      <div class="space-y-4">
        <div v-for="t in data.tasks" :key="t.id" class="wise-card rounded-[28px] p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="text-base font-extrabold text-[#0e0f0c]">{{ t.donor_name }}</span>
              <span class="ml-2 rounded-full bg-[#def7cd] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#123802]">{{ t.status }}</span>
            </div>
            <span class="font-mono text-xs font-bold text-[#123802]">{{ t.zone_name }} · Est. {{ Number(t.estimated_l).toFixed(1) }} L</span>
          </div>
          <p class="mt-1.5 text-xs text-slate-600">Alamat: {{ t.address_private }}</p>
          <div class="mt-4 flex flex-wrap items-center gap-3">
            <button v-if="t.status === 'assigned'" @click="runAction(() => apiFetch(`/deposits/${t.id}/en-route`, { method: 'POST' }), 'Status diperbarui ke En Route!')" class="btn-forest px-4 py-2 text-xs cursor-pointer">
              Mulai Perjalanan (En Route)
            </button>
            <div v-if="t.status === 'en_route'" class="flex flex-wrap items-center gap-2">
              <input v-model.number="inspectMap[t.id].offered" type="number" step="0.5" placeholder="Diserahkan (L)" class="w-28 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0e0f0c]" />
              <input v-model.number="inspectMap[t.id].accepted" type="number" step="0.5" placeholder="Diterima (L)" class="w-28 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0e0f0c]" />
              <button
                @click="
                  runAction(
                    () =>
                      apiFetch(`/deposits/${t.id}/inspect`, {
                        method: 'POST',
                        body: JSON.stringify({
                          offeredL: inspectMap[t.id].offered,
                          acceptedL: inspectMap[t.id].accepted,
                          rejectedL: Math.max(0, inspectMap[t.id].offered - inspectMap[t.id].accepted),
                          reason: inspectMap[t.id].offered > inspectMap[t.id].accepted ? 'Sebagian tercampur air' : undefined,
                        }),
                      }),
                    'Hasil pengukuran berhasil dicatat!'
                  )
                "
                class="btn-lime px-4 py-2 text-xs cursor-pointer"
              >
                Simpan Hasil Ukur
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- PANEL USAHA KULINER -->
    <template v-else-if="panelType === 'usaha' && data">
      <div class="mb-6 flex items-center gap-3">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="canned-food" :size="30" /></div>
        <div>
          <h1 class="text-2xl font-extrabold text-[#0e0f0c]">{{ data.organization?.org_name }}</h1>
          <p class="text-xs text-slate-600">Kelola staf dapur, saldo usaha, dan status Green Badge.</p>
        </div>
      </div>
      <div class="grid gap-5 lg:grid-cols-2">
        <div class="wise-card rounded-[28px] p-6">
          <h2 class="text-base font-extrabold text-[#0e0f0c] mb-3">Anggota Tim Dapur</h2>
          <div class="space-y-2 mb-4">
            <div v-for="s in data.staff" :key="s.user_id" class="flex items-center justify-between rounded-2xl bg-[#f8fdf5] border border-slate-100 px-4 py-2.5 text-xs">
              <div>
                <div class="font-bold text-[#0e0f0c]">{{ s.display_name }}</div>
                <div class="text-slate-500">{{ s.email }}</div>
              </div>
              <span class="rounded-full bg-[#def7cd] px-2.5 py-0.5 font-extrabold uppercase text-[#123802]">{{ s.role }}</span>
            </div>
          </div>
          <form v-if="data.role === 'owner'" @submit.prevent="runAction(() => apiFetch('/culinary/staff', { method: 'POST', body: JSON.stringify({ email: staffEmail }) }), 'Staf dapur berhasil ditambahkan!'); staffEmail = ''" class="flex gap-2">
            <input v-model="staffEmail" type="email" required placeholder="Email akun staf..." class="flex-1 rounded-2xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-[#0e0f0c]" />
            <button class="btn-lime px-4 py-2 text-xs cursor-pointer">Tambah Staf</button>
          </form>
        </div>
        <div class="wise-card rounded-[28px] p-6">
          <h2 class="text-base font-extrabold text-[#0e0f0c] mb-2">Status Green Badge Publik</h2>
          <p v-if="data.badge" class="text-xs font-semibold text-[#123802]">
            Kode Publik: <code class="font-mono">{{ data.badge.public_code }}</code> · Berlaku hingga {{ new Date(data.badge.valid_until).toLocaleDateString("id-ID") }}
          </p>
          <p v-else class="text-xs text-slate-500">Belum ada Green Badge aktif. Lanjutkan setoran rutin agar otomatis dievaluasi.</p>
        </div>
      </div>
    </template>

    <!-- PANEL MERCHANT -->
    <template v-else-if="panelType === 'merchant' && data">
      <div class="mb-6 flex items-center gap-3">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="groceries" :size="30" /></div>
        <div>
          <h1 class="text-2xl font-extrabold text-[#0e0f0c]">Panel Merchant · {{ data.merchant?.org_name }}</h1>
          <p class="text-xs text-slate-600">Validasi token QR pelanggan di kasir & pantau promo aktif.</p>
        </div>
      </div>
      <div class="grid gap-5 lg:grid-cols-2">
        <div class="wise-card rounded-[28px] p-6 space-y-3">
          <h2 class="text-base font-extrabold text-[#0e0f0c]">Validasi & Gunakan Voucher QR</h2>
          <input v-model="qrInput" placeholder="Tempel token QR voucher (v1.uuid.sig)..." class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-mono text-[#0e0f0c]" />
          <div class="flex gap-2">
            <button @click="runAction(() => apiFetch('/vouchers/validate', { method: 'POST', body: JSON.stringify({ tokenOrCode: qrInput, confirmUse: false }) }), 'Voucher VALID dan siap dipakai!')" class="btn-forest px-4 py-2 text-xs cursor-pointer">
              Cek Validitas
            </button>
            <button @click="runAction(() => apiFetch('/vouchers/validate', { method: 'POST', body: JSON.stringify({ tokenOrCode: qrInput, confirmUse: true }) }), 'Voucher berhasil ditandai TERPAKAI!')" class="btn-lime px-4 py-2 text-xs cursor-pointer">
              Konfirmasi Pakai
            </button>
          </div>
        </div>
        <div class="wise-card rounded-[28px] p-6">
          <h2 class="text-base font-extrabold text-[#0e0f0c] mb-3">Daftar Promo Anda</h2>
          <div class="space-y-2">
            <div v-for="o in data.offers" :key="o.id" class="flex items-center justify-between rounded-2xl bg-[#f8fdf5] border border-slate-100 px-4 py-2.5 text-xs">
              <span class="font-bold text-[#0e0f0c]">{{ o.title }}</span>
              <span class="font-mono font-bold text-[#123802]">{{ o.price_points }} pts · Stok {{ o.remaining }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- PANEL FASILITAS -->
    <template v-else-if="panelType === 'fasilitas' && data">
      <div class="mb-6 flex items-center gap-3">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="environment" :size="30" /></div>
        <div>
          <h1 class="text-2xl font-extrabold text-[#0e0f0c]">Panel Fasilitas Pengolah Biofuel</h1>
          <p class="text-xs text-slate-600">Konfirmasi penerimaan batch UCO dan unggah tanda terima digital.</p>
        </div>
      </div>
      <div class="space-y-4">
        <div v-for="b in data.batches" :key="b.id" class="wise-card rounded-[28px] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="text-base font-extrabold text-[#0e0f0c]">{{ b.batch_code }} · {{ String(b.pathway).toUpperCase() }}</div>
            <div class="text-xs text-slate-600">Dikirim: {{ Number(b.sent_l).toFixed(1) }} L · Status: <strong class="text-[#123802] uppercase">{{ b.status }}</strong></div>
          </div>
          <button v-if="b.status === 'sent'" @click="runAction(() => apiFetch(`/shipments/${b.id}/receive`, { method: 'POST', body: JSON.stringify({ acceptedL: Number(b.sent_l), rejectedL: 0, evidenceContent: `Berita Acara ${b.batch_code}` }) }), `Batch ${b.batch_code} berhasil diterima!`)" class="btn-lime flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
            <CheckCircle2 class="h-4 w-4" /> Konfirmasi Terima Batch
          </button>
        </div>
      </div>
    </template>

    <!-- PANEL OPERASIONAL -->
    <template v-else-if="panelType === 'operasional' && data">
      <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="event" :size="30" /></div>
          <div>
            <h1 class="text-2xl font-extrabold text-[#0e0f0c]">Panel Operasional, Keuangan & Penelaah</h1>
            <p class="text-xs text-slate-600">Tugaskan petugas, selesaikan payout, dan ekspor rekonsiliasi.</p>
          </div>
        </div>
        <a href="/api/export?format=csv" target="_blank" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
          <Download class="h-4 w-4" /> Unduh CSV Rekonsiliasi
        </a>
      </div>

      <div class="grid gap-5 lg:grid-cols-2">
        <div class="wise-card rounded-[28px] p-6">
          <h2 class="text-base font-extrabold text-[#0e0f0c] mb-3">Antrean Setoran & Penugasan</h2>
          <div class="space-y-3">
            <div v-for="d in data.deposits.slice(0, 10)" :key="d.id" class="rounded-2xl bg-[#f8fdf5] border border-slate-100 p-3.5 text-xs">
              <div class="flex items-center justify-between">
                <span class="font-bold text-[#0e0f0c]">{{ d.donor_name }} · {{ d.zone_name }}</span>
                <span class="rounded-full bg-[#def7cd] px-2.5 py-0.5 uppercase text-[#123802] font-extrabold text-[10px]">{{ d.status }}</span>
              </div>
              <div v-if="data.permissions?.canOps && d.status === 'requested'" class="mt-2 flex gap-2">
                <select v-model="assignMap[d.id]" class="flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0e0f0c]">
                  <option value="" disabled>Pilih Petugas...</option>
                  <option v-for="c in data.collectors" :key="c.id" :value="c.id">{{ c.display_name }}</option>
                </select>
                <button @click="runAction(() => apiFetch(`/deposits/${d.id}/assign`, { method: 'POST', body: JSON.stringify({ collectorId: assignMap[d.id] }) }), 'Petugas berhasil ditugaskan!')" class="btn-lime px-3.5 py-1 text-xs cursor-pointer">
                  Tugaskan
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="wise-card rounded-[28px] p-6">
          <h2 class="text-base font-extrabold text-[#0e0f0c] mb-3">Antrean Payout Keuangan</h2>
          <div class="space-y-3">
            <div v-for="p in data.payouts.slice(0, 10)" :key="p.id" class="flex items-center justify-between rounded-2xl bg-[#f8fdf5] border border-slate-100 p-3.5 text-xs">
              <div>
                <div class="font-bold text-[#0e0f0c]">{{ p.donor_name }}</div>
                <div class="text-slate-500">Rp {{ Number(p.amount).toLocaleString("id-ID") }} · {{ p.status }}</div>
              </div>
              <button v-if="data.permissions?.canFinance && ['held', 'processing', 'review'].includes(p.status)" @click="runAction(() => apiFetch(`/payouts/${p.id}/resolve`, { method: 'POST', body: JSON.stringify({ outcome: 'paid', externalRef: `TRF-${Date.now()}` }) }), 'Payout ditandai TERBAYAR!')" class="btn-lime px-3.5 py-1.5 text-xs cursor-pointer">
                Tandai Paid
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- PROFIL AKUN -->
    <template v-else>
      <div class="max-w-lg mx-auto wise-card rounded-[32px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f4fcf0]"><AppIcon name="old-people" :size="28" /></div>
          <h1 class="text-xl font-extrabold text-[#0e0f0c]">Profil Akun Saya</h1>
        </div>
        <form @submit.prevent="runAction(async () => { await apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify({ displayName: profileName }) }); await auth.fetchMe(); }, 'Profil berhasil diperbarui!')" class="space-y-4">
          <div>
            <label class="mb-1 block text-xs font-bold text-[#0e0f0c]">Email</label>
            <input :value="auth.actor?.email" disabled class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-[#0e0f0c]">Nama Tampilan</label>
            <input v-model="profileName" required class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0e0f0c]" />
          </div>
          <button class="btn-lime w-full py-2.5 text-sm cursor-pointer">Simpan Perubahan</button>
        </form>
      </div>
    </template>
  </div>
</template>
