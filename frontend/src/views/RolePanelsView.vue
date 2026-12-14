<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AppIcon from "../components/AppIcon.vue";
import { CheckCircle2, Pencil, Plus, Trash2, X } from "lucide-vue-next";

const route = useRoute();
const auth = useAuthStore();
// Ikon profil mengikuti peran akun.
const roleIcon = computed(() =>
  auth.is("admin") ? "admin"
  : auth.is("courier") ? "courier"
  : auth.is("facility") ? "environment"
  : auth.is("umkm") ? "umkm"
  : "household"
);
const panelType = computed(() => String(route.meta.panel || "akun"));

const loading = ref(false);
const msg = ref("");
const err = ref("");
const data = ref<any>(null);

const profileName = ref(auth.actor?.display_name || "");
const inspectMap = ref<Record<string, { offered: number; accepted: number }>>({});

// ---- Tanki penampungan (fasilitas & admin) ----
interface Tank {
  id: string;
  processor_id: string;
  processor_name: string;
  name: string;
  address: string | null;
  capacity_l: string | number;
  stored_l: string | number;
  active: boolean;
}
const tanks = ref<Tank[]>([]);
const processors = ref<{ id: string; name: string }[]>([]);
const canPickProcessor = ref(false);
const emptyTank = () => ({ name: "", address: "", capacityL: 1000, storedL: 0, active: true, processorId: "" });
const tankForm = ref(emptyTank());
const editingTank = ref<string | null>(null);
const showTankForm = ref(false);

const fmtL = (v: number | string) => Number(v || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });
const fillPct = (t: Tank) => Math.min(100, (Number(t.stored_l) / Number(t.capacity_l)) * 100);
const tankTotals = computed(() => {
  const act = tanks.value.filter((t) => t.active);
  const cap = act.reduce((a, t) => a + Number(t.capacity_l), 0);
  const stored = act.reduce((a, t) => a + Number(t.stored_l), 0);
  return { count: act.length, cap, stored, free: cap - stored };
});

// Tanki tujuan per batch. Default: tanki aktif dengan sisa ruang paling lega yang muat.
const receiveTank = ref<Record<string, string>>({});
const freeL = (t: Tank) => Number(t.capacity_l) - Number(t.stored_l);
const activeTanks = computed(() => tanks.value.filter((t) => t.active));
function pickDefaultTanks(batches: any[]) {
  for (const b of batches || []) {
    if (b.status !== "sent" || receiveTank.value[b.id]) continue;
    const need = Number(b.sent_l);
    const best = [...activeTanks.value].sort((x, y) => freeL(y) - freeL(x)).find((t) => freeL(t) >= need);
    receiveTank.value[b.id] = best?.id || activeTanks.value[0]?.id || "";
  }
}
function receiveBatch(b: any) {
  const tankId = receiveTank.value[b.id] || undefined;
  const tank = tanks.value.find((t) => t.id === tankId);
  runAction(
    () =>
      apiFetch(`/shipments/${b.id}/receive`, {
        method: "POST",
        body: JSON.stringify({ acceptedL: Number(b.sent_l), rejectedL: 0, evidenceContent: `Berita Acara ${b.batch_code}`, tankId }),
      }),
    tank ? `Batch ${b.batch_code} diterima dan masuk ke ${tank.name}.` : `Batch ${b.batch_code} berhasil diterima!`
  );
}

async function loadTanks() {
  const res = await apiFetch<{ tanks: Tank[]; processors: any[]; canPickProcessor: boolean }>("/facility/tanks");
  tanks.value = res.tanks || [];
  processors.value = res.processors || [];
  canPickProcessor.value = res.canPickProcessor;
}

function openNewTank() {
  editingTank.value = null;
  tankForm.value = { ...emptyTank(), processorId: processors.value[0]?.id || "" };
  showTankForm.value = true;
}
function openEditTank(t: Tank) {
  editingTank.value = t.id;
  tankForm.value = {
    name: t.name,
    address: t.address || "",
    capacityL: Number(t.capacity_l),
    storedL: Number(t.stored_l),
    active: t.active,
    processorId: t.processor_id,
  };
  showTankForm.value = true;
}
function saveTank() {
  const id = editingTank.value;
  const body = JSON.stringify(tankForm.value);
  runAction(
    async () => {
      await apiFetch(id ? `/facility/tanks/${id}` : "/facility/tanks", { method: id ? "PATCH" : "POST", body });
      showTankForm.value = false;
    },
    id ? "Tanki diperbarui." : "Tanki ditambahkan."
  );
}
function removeTank(t: Tank) {
  if (!confirm(`Hapus ${t.name}? Data tanki ini tidak bisa dikembalikan.`)) return;
  runAction(() => apiFetch(`/facility/tanks/${t.id}`, { method: "DELETE" }), `${t.name} dihapus.`);
}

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
    } else if (panelType.value === "fasilitas") {
      const [batches] = await Promise.all([apiFetch("/facility/batches"), loadTanks()]);
      data.value = batches;
      pickDefaultTanks((batches as any).batches);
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
  <div class="py-2">
    <div v-if="msg" class="mb-4 rounded-2xl border border-[#68B0AB] bg-[#C8D5B9] p-3.5 text-xs font-bold text-[#1E3526]">{{ msg }}</div>
    <div v-if="err" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">{{ err }}</div>

    <!-- PANEL PETUGAS -->
    <template v-if="panelType === 'petugas' && data">
      <div class="mb-6 flex items-center gap-3">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="courier" :size="30" alt="Kurir" /></div>
        <div>
          <h1 class="text-2xl font-extrabold text-[#1E3526]">Panel Petugas Lapangan</h1>
          <p class="text-xs text-slate-600">Kelola perjalanan penjemputan & catat pengukuran volumetrik di lokasi.</p>
        </div>
      </div>
      <div class="space-y-4">
        <div v-for="t in data.tasks" :key="t.id" class="wise-card rounded-[28px] p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="text-base font-extrabold text-[#1E3526]">{{ t.donor_name }}</span>
              <span class="ml-2 rounded-full bg-[#C8D5B9] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#1E3526]">{{ t.status }}</span>
            </div>
            <span class="font-mono text-xs font-bold text-[#1E3526]">{{ t.zone_name }} · Est. {{ Number(t.estimated_l).toFixed(1) }} L</span>
          </div>
          <p class="mt-1.5 text-xs text-slate-600">Alamat: {{ t.address_private }}</p>
          <div class="mt-4 flex flex-wrap items-center gap-3">
            <button v-if="t.status === 'assigned'" @click="runAction(() => apiFetch(`/deposits/${t.id}/en-route`, { method: 'POST' }), 'Status diperbarui ke En Route!')" class="btn-forest px-4 py-2 text-xs cursor-pointer">
              Mulai Perjalanan (En Route)
            </button>
            <div v-if="t.status === 'en_route'" class="flex flex-wrap items-center gap-2">
              <input v-model.number="inspectMap[t.id].offered" type="number" step="0.5" placeholder="Diserahkan (L)" class="w-28 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1E3526]" />
              <input v-model.number="inspectMap[t.id].accepted" type="number" step="0.5" placeholder="Diterima (L)" class="w-28 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1E3526]" />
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
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="umkm" :size="30" alt="UMKM" /></div>
        <div>
          <h1 class="text-2xl font-extrabold text-[#1E3526]">{{ data.organization?.org_name }}</h1>
          <p class="text-xs text-slate-600">Profil usaha, saldo usaha, dan status Green Merchant Badge.</p>
        </div>
      </div>
      <div class="grid gap-5 lg:grid-cols-2">
        <div class="wise-card rounded-[28px] p-6">
          <h2 class="text-base font-extrabold text-[#1E3526] mb-3">Profil Usaha</h2>
          <dl class="grid grid-cols-2 gap-3 text-xs">
            <div class="rounded-2xl bg-[#FAF3DD] border border-slate-100 px-4 py-2.5">
              <dt class="text-slate-500">Nama usaha</dt>
              <dd class="font-bold text-[#1E3526]">{{ data.organization?.org_name }}</dd>
            </div>
            <div class="rounded-2xl bg-[#FAF3DD] border border-slate-100 px-4 py-2.5">
              <dt class="text-slate-500">Verifikasi</dt>
              <dd class="font-bold text-[#1E3526]">{{ data.organization?.org_verified_at ? "Terverifikasi" : "Menunggu verifikasi" }}</dd>
            </div>
            <div class="rounded-2xl bg-[#FAF3DD] border border-slate-100 px-4 py-2.5">
              <dt class="text-slate-500">Saldo usaha</dt>
              <dd class="font-bold text-[#1E3526]">Rp {{ Number(data.wallet?.available_idr || 0).toLocaleString("id-ID") }}</dd>
            </div>
            <div class="rounded-2xl bg-[#FAF3DD] border border-slate-100 px-4 py-2.5">
              <dt class="text-slate-500">Total setoran</dt>
              <dd class="font-bold text-[#1E3526]">{{ data.deposits?.length || 0 }} kali</dd>
            </div>
          </dl>
        </div>
        <div class="wise-card rounded-[28px] p-6">
          <h2 class="text-base font-extrabold text-[#1E3526] mb-2">Status Green Badge Publik</h2>
          <p v-if="data.badge" class="text-xs font-semibold text-[#1E3526]">
            Kode Publik: <code class="font-mono">{{ data.badge.public_code }}</code> · Berlaku hingga {{ new Date(data.badge.valid_until).toLocaleDateString("id-ID") }}
          </p>
          <p v-else class="text-xs text-slate-500">Belum ada Green Badge aktif. Lanjutkan setoran rutin agar otomatis dievaluasi.</p>
        </div>
      </div>
    </template>

    <!-- PANEL FASILITAS -->
    <template v-else-if="panelType === 'fasilitas' && data">
      <div class="mb-6 flex items-center gap-3">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80"><AppIcon name="environment" :size="30" /></div>
        <div>
          <h1 class="text-2xl font-extrabold text-[#1E3526]">Panel Fasilitas Pengolah Biofuel</h1>
          <p class="text-xs text-slate-600">Kelola tanki penampungan, lalu konfirmasi batch UCO yang tiba.</p>
        </div>
      </div>

      <!-- TANKI PENAMPUNGAN -->
      <section class="mb-8" aria-labelledby="tankT">
        <div class="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="tankT" class="text-lg font-extrabold text-[#1E3526]">Tanki penampungan</h2>
            <p v-if="tankTotals.count" class="text-xs text-slate-600">
              {{ tankTotals.count }} tanki aktif · terisi {{ fmtL(tankTotals.stored) }} dari {{ fmtL(tankTotals.cap) }} L ·
              sisa ruang <strong class="text-[#1E3526]">{{ fmtL(tankTotals.free) }} L</strong>
            </p>
          </div>
          <button type="button" class="btn-lime flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer" @click="openNewTank">
            <Plus class="h-4 w-4" /> Tambah tanki
          </button>
        </div>

        <form v-if="showTankForm" class="wise-card mb-4 grid gap-3 rounded-[24px] p-5 sm:grid-cols-2" @submit.prevent="saveTank">
          <div class="sm:col-span-2 flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-[#1E3526]">{{ editingTank ? "Ubah tanki" : "Tanki baru" }}</h3>
            <button type="button" class="text-slate-500 cursor-pointer" aria-label="Tutup formulir" @click="showTankForm = false"><X class="h-4 w-4" /></button>
          </div>
          <label v-if="canPickProcessor && !editingTank" class="sm:col-span-2 text-xs font-bold text-[#1E3526]">
            Fasilitas pemilik
            <select v-model="tankForm.processorId" required class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option v-for="p in processors" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>
          </label>
          <label class="text-xs font-bold text-[#1E3526]">
            Nama tanki
            <input v-model="tankForm.name" required minlength="2" placeholder="Tanki Utama B" class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
          </label>
          <label class="text-xs font-bold text-[#1E3526]">
            Lokasi
            <input v-model="tankForm.address" placeholder="Gudang 2, Jl. Bypass Padang" class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
          </label>
          <label class="text-xs font-bold text-[#1E3526]">
            Kapasitas (L)
            <input v-model.number="tankForm.capacityL" type="number" min="1" step="1" required class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
          </label>
          <label class="text-xs font-bold text-[#1E3526]">
            Isi sekarang (L)
            <input v-model.number="tankForm.storedL" type="number" min="0" :max="tankForm.capacityL" step="0.5" required class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
          </label>
          <label class="flex items-center gap-2 text-xs font-bold text-[#1E3526]">
            <input v-model="tankForm.active" type="checkbox" /> Tanki dipakai
          </label>
          <div class="sm:col-span-2 flex justify-end">
            <button class="btn-forest px-5 py-2 text-xs cursor-pointer">{{ editingTank ? "Simpan perubahan" : "Tambah tanki" }}</button>
          </div>
        </form>

        <div v-if="tanks.length" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <article v-for="t in tanks" :key="t.id" class="wise-card flex gap-4 rounded-[24px] p-5" :class="{ 'opacity-60': !t.active }">
            <div class="tank-gauge" :style="{ '--fill': `${fillPct(t)}%` }" :aria-label="`Terisi ${Math.round(fillPct(t))} persen`" role="img">
              <span class="tank-oil"></span>
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="truncate text-sm font-extrabold text-[#1E3526]">{{ t.name }}</h3>
              <p v-if="canPickProcessor || processors.length" class="truncate text-[11px] text-slate-500">{{ t.processor_name }}</p>
              <p class="truncate text-xs text-slate-600">{{ t.address || "Lokasi belum diisi" }}</p>
              <p class="mt-2 text-xs text-[#1E3526]">
                <strong class="text-base font-extrabold">{{ fmtL(t.stored_l) }}</strong> / {{ fmtL(t.capacity_l) }} L
                <span v-if="!t.active" class="ml-1 text-slate-500">(tidak dipakai)</span>
              </p>
              <div class="mt-3 flex gap-2">
                <button type="button" class="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-[#1E3526] cursor-pointer" @click="openEditTank(t)">
                  <Pencil class="h-3.5 w-3.5" /> Ubah
                </button>
                <button type="button" class="flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700 cursor-pointer" @click="removeTank(t)">
                  <Trash2 class="h-3.5 w-3.5" /> Hapus
                </button>
              </div>
            </div>
          </article>
        </div>
        <p v-else-if="!showTankForm" class="wise-card rounded-[24px] p-5 text-xs text-slate-600">
          Belum ada tanki. Tambahkan tanki pertama agar kapasitas penampungan terlihat.
        </p>
      </section>

      <h2 class="mb-3 text-lg font-extrabold text-[#1E3526]">Batch kiriman</h2>
      <p v-if="!data.batches?.length" class="text-xs text-slate-600">Belum ada batch yang dikirim ke fasilitas ini.</p>
      <div class="space-y-4">
        <div v-for="b in data.batches" :key="b.id" class="wise-card rounded-[28px] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="text-base font-extrabold text-[#1E3526]">{{ b.batch_code }} · {{ String(b.pathway).toUpperCase() }}</div>
            <div class="text-xs text-slate-600">Dikirim: {{ Number(b.sent_l).toFixed(1) }} L · Status: <strong class="text-[#1E3526] uppercase">{{ b.status }}</strong></div>
            <div v-if="b.tank_name" class="mt-1 text-xs font-semibold text-[#1E3526]">Masuk ke {{ b.tank_name }}</div>
          </div>
          <div v-if="b.status === 'sent'" class="flex flex-wrap items-center gap-2">
            <label v-if="activeTanks.length" class="text-xs font-bold text-[#1E3526]">
              Tanki tujuan
              <select v-model="receiveTank[b.id]" class="ml-1 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs">
                <option v-for="t in activeTanks" :key="t.id" :value="t.id">
                  {{ t.name }} · sisa {{ fmtL(freeL(t)) }} L{{ freeL(t) < Number(b.sent_l) ? " (tidak muat)" : "" }}
                </option>
              </select>
            </label>
            <button @click="receiveBatch(b)" class="btn-lime flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
              <CheckCircle2 class="h-4 w-4" /> Konfirmasi Terima Batch
            </button>
          </div>
        </div>
      </div>
    </template>

    <!-- PROFIL AKUN -->
    <template v-else>
      <div class="max-w-lg mx-auto wise-card rounded-[32px] p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FAF3DD]"><AppIcon :name="roleIcon" :size="28" /></div>
          <h1 class="text-xl font-extrabold text-[#1E3526]">Profil Akun Saya</h1>
        </div>
        <form @submit.prevent="runAction(async () => { await apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify({ displayName: profileName }) }); await auth.fetchMe(); }, 'Profil berhasil diperbarui!')" class="space-y-4">
          <div>
            <label class="mb-1 block text-xs font-bold text-[#1E3526]">Email</label>
            <input :value="auth.actor?.email" disabled class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-[#1E3526]">Nama Tampilan</label>
            <input v-model="profileName" required class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1E3526]" />
          </div>
          <button class="btn-lime w-full py-2.5 text-sm cursor-pointer">Simpan Perubahan</button>
        </form>
      </div>
    </template>
  </div>
</template>

<style scoped>
.tank-gauge {
  position: relative;
  flex: none;
  width: 40px;
  height: 96px;
  border: 2px solid rgba(15, 46, 42, 0.22);
  border-radius: 10px 10px 14px 14px;
  background: rgba(15, 46, 42, 0.04);
  overflow: hidden;
}
.tank-oil {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--fill);
  background: linear-gradient(90deg, #b86e00, #e8a317 35%, #f6c453 60%, #e8a317 85%, #b86e00);
  transition: height 0.6s ease;
}
:where(html.dark) .tank-gauge {
  border-color: rgba(220, 240, 232, 0.3);
  background: rgba(220, 240, 232, 0.05);
}
@media (prefers-reduced-motion: reduce) {
  .tank-oil { transition: none; }
}
</style>
