<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import PickupRouteMap from "../components/PickupRouteMap.vue";
import {
  Store,
  Home,
  Minus,
  Plus,
  Lock,
  CheckCircle2,
  XCircle,
  MapPin,
} from "lucide-vue-next";

const auth = useAuthStore();
const ui = useUiStore();
const options = ref<any>({ zones: [], rates: [], slots: [] });
const deposits = ref<any[]>([]);
const selectedZoneId = ref("");
const selectedDateKey = ref("");
const selectedSlotId = ref("");
const estimatedL = ref(12.5);
const addressStreet = ref("");
const landmark = ref("");
const asCulinary = ref(false);
const message = ref("");
const error = ref("");
const busy = ref(false);

const culinaryOrgName = computed(
  () => auth.actor?.memberships.find((m) => m.org_kind === "culinary")?.org_name || "Usaha Kuliner"
);

const accountLabel = computed(() =>
  asCulinary.value && auth.actor?.culinary_donor_id ? culinaryOrgName.value : "Pribadi"
);

const selectedZoneName = computed(
  () => options.value.zones.find((z: any) => z.id === selectedZoneId.value)?.name || "Kota Padang"
);

const activeRate = computed(() => options.value.rates.find((r: any) => r.zone_id === selectedZoneId.value));
const cashPerL = computed(() => Number(activeRate.value?.cash_per_l || 5000));
const ptsPerL = computed(() => Number(activeRate.value?.points_per_l || 10));
const minL = computed(() => Number(activeRate.value?.min_l || 5));

const estCash = computed(() => Math.round(Math.max(0, estimatedL.value) * cashPerL.value));
const estPoints = computed(() => Math.floor(Math.max(0, estimatedL.value) * ptsPerL.value));

const slotsForZone = computed(() =>
  (options.value.slots || []).filter((s: any) => s.zone_id === selectedZoneId.value)
);

function dateKeyFromIso(iso: string) {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const dayGroups = computed(() => {
  const map = new Map<string, { key: string; weekday: string; dayNum: number; month: string; slots: any[] }>();
  for (const s of slotsForZone.value) {
    const k = dateKeyFromIso(s.starts_at);
    if (!map.has(k)) {
      const dt = new Date(s.starts_at);
      map.set(k, {
        key: k,
        weekday: dt.toLocaleDateString("id-ID", { weekday: "short" }),
        dayNum: dt.getDate(),
        month: dt.toLocaleDateString("id-ID", { month: "short" }),
        slots: [],
      });
    }
    map.get(k)!.slots.push(s);
  }
  return Array.from(map.values());
});

const slotsForSelectedDay = computed(
  () => dayGroups.value.find((g) => g.key === selectedDateKey.value)?.slots || []
);

const selectedSlotObj = computed(() =>
  slotsForZone.value.find((s: any) => s.id === selectedSlotId.value)
);

function formatSlotTimeRange(s: any) {
  const fmt = (d: Date) =>
    `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  return `${fmt(new Date(s.starts_at))}–${fmt(new Date(s.ends_at))}`;
}

const selectedSlotText = computed(() => {
  if (!selectedSlotObj.value) return "Belum dipilih";
  const dt = new Date(selectedSlotObj.value.starts_at);
  const wd = dt.toLocaleDateString("id-ID", { weekday: "short" });
  const mo = dt.toLocaleDateString("id-ID", { month: "short" });
  return `${wd}, ${dt.getDate()} ${mo} · ${formatSlotTimeRange(selectedSlotObj.value)}`;
});

const step2Complete = computed(() => addressStreet.value.trim().length > 0 && estimatedL.value >= minL.value);
const step3Complete = computed(() => Boolean(selectedSlotId.value));

function adjustVolume(delta: number) {
  const next = Math.max(0.5, Math.round((Number(estimatedL.value || 0) + delta) * 10) / 10);
  estimatedL.value = next;
}

function formatLiter(v: number) {
  return Number(v || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

watch(dayGroups, (groups) => {
  if (groups.length && !groups.some((g) => g.key === selectedDateKey.value)) {
    selectedDateKey.value = groups[0].key;
    selectedSlotId.value = "";
  }
});

watch(selectedZoneId, () => {
  selectedSlotId.value = "";
  if (dayGroups.value.length) selectedDateKey.value = dayGroups.value[0].key;
});

async function loadAll() {
  const [optRes, depRes] = await Promise.all([apiFetch("/booking/options"), apiFetch("/deposits")]);
  options.value = optRes;
  deposits.value = depRes.deposits || [];
  if (!selectedZoneId.value && optRes.zones?.length) {
    selectedZoneId.value = optRes.zones[0].id;
  }
  if (auth.actor?.culinary_donor_id) {
    asCulinary.value = true;
  }
}

async function submitDeposit() {
  if (!selectedSlotId.value || estimatedL.value < minL.value || !addressStreet.value.trim()) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  const fullAddress = landmark.value.trim()
    ? `${addressStreet.value.trim()} (${landmark.value.trim()})`
    : addressStreet.value.trim();

  try {
    await apiFetch("/deposits", {
      method: "POST",
      body: JSON.stringify({
        slotId: selectedSlotId.value,
        estimatedL: estimatedL.value,
        addressPrivate: fullAddress,
        asCulinary: asCulinary.value,
        expectedCashPerL: activeRate.value?.cash_per_l,
        expectedPointsPerL: activeRate.value?.points_per_l,
      }),
    });
    message.value = "Penjemputan berhasil dipesan! Slot Anda telah dikunci.";
    ui.triggerOilSpill();
    addressStreet.value = "";
    landmark.value = "";
    selectedSlotId.value = "";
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
  <div class="setor-page">
    <div v-if="message" class="mb-4 rounded-2xl border border-[#14B8A6]/40 bg-[#D5EDE6] p-3.5 text-xs font-bold text-[#0B1F1C]">
      {{ message }}
    </div>
    <div v-if="error" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
      {{ error }}
    </div>

    <div class="wizard">
      <!-- LEFT FORM CARD -->
      <form class="w-card" @submit.prevent="submitDeposit">
        <div>
          <div class="progress" aria-hidden="true">
            <span class="on"></span>
            <span :class="{ on: step2Complete }"></span>
            <span :class="{ on: step3Complete }"></span>
          </div>
          <p class="mt-2 text-xs font-bold text-[#5C7570]">Isian tersimpan aman jika koneksi terputus.</p>
        </div>

        <!-- STEP 1: SETOR ATAS NAMA -->
        <div class="block">
          <h2><span class="n">1</span>Setor atas nama</h2>
          <div class="acct">
            <button
              v-if="auth.actor?.culinary_donor_id"
              type="button"
              class="opt"
              :class="{ checked: asCulinary }"
              @click="asCulinary = true"
            >
              <span class="ic"><Store class="h-5 w-5" /></span>
              <span>
                <b>{{ culinaryOrgName }}</b>
                <small>Akun usaha · Anda pemilik</small>
              </span>
            </button>

            <button
              type="button"
              class="opt"
              :class="{ checked: !asCulinary || !auth.actor?.culinary_donor_id }"
              @click="asCulinary = false"
            >
              <span class="ic"><Home class="h-5 w-5" /></span>
              <span>
                <b>Pribadi</b>
                <small>Dompet rumah tangga</small>
              </span>
            </button>

            <div v-if="!auth.actor?.culinary_donor_id" class="opt disabled">
              <span class="ic"><Store class="h-5 w-5" /></span>
              <span>
                <b>Akun usaha</b>
                <small>Khusus mitra kuliner</small>
              </span>
            </div>
          </div>
        </div>

        <!-- STEP 2: LOKASI & VOLUME -->
        <div class="block">
          <h2><span class="n">2</span>Lokasi &amp; volume</h2>

          <div v-if="options.zones.length > 1" class="field">
            <label for="zone">Wilayah layanan</label>
            <select id="zone" v-model="selectedZoneId" class="w-input">
              <option v-for="z in options.zones" :key="z.id" :value="z.id">{{ z.name }}</option>
            </select>
          </div>

          <div class="field">
            <label for="addr">Alamat penjemputan</label>
            <input
              id="addr"
              v-model="addressStreet"
              class="w-input"
              placeholder="Jl. Prof. Dr. Hamka No. 12, Air Tawar Barat"
              required
            />
          </div>

          <div class="g-2">
            <div class="field">
              <label for="mark">Patokan <span class="font-normal text-[#5C7570]">(opsional)</span></label>
              <input id="mark" v-model="landmark" class="w-input" placeholder="mis. depan masjid, pagar hijau" />
            </div>

            <div class="field">
              <label for="est">Perkiraan liter</label>
              <div class="stepper">
                <button type="button" aria-label="Kurangi 0,5 liter" @click="adjustVolume(-0.5)">
                  <Minus class="h-4 w-4" />
                </button>
                <input id="est" v-model.number="estimatedL" type="number" step="0.5" min="0.5" />
                <button type="button" aria-label="Tambah 0,5 liter" @click="adjustVolume(0.5)">
                  <Plus class="h-4 w-4" />
                </button>
              </div>
              <span v-if="estimatedL < minL" class="text-xs font-bold text-[#B0453A]">
                Kurang {{ formatLiter(minL - estimatedL) }} L dari minimum {{ minL }} L.
              </span>
              <span v-else class="text-xs text-[#5C7570]">
                Minimum {{ minL }} L. Hanya untuk perencanaan rute.
              </span>
            </div>
          </div>

          <PickupRouteMap :zone-name="selectedZoneName" :liters="estimatedL" :address="addressStreet" />
        </div>

        <!-- STEP 3: PILIH SLOT -->
        <div class="block">
          <h2><span class="n">3</span>Pilih slot</h2>

          <div v-if="dayGroups.length === 0" class="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-xs text-[#5C7570]">
            Belum ada slot penjemputan tersedia untuk wilayah ini.
          </div>

          <template v-else>
            <div class="days" role="group" aria-label="Pilih hari">
              <button
                v-for="g in dayGroups"
                :key="g.key"
                type="button"
                class="day"
                :aria-pressed="selectedDateKey === g.key"
                @click="selectedDateKey = g.key; selectedSlotId = ''"
              >
                <small>{{ g.weekday }}</small>
                <b>{{ g.dayNum }}</b>
                <small>{{ g.month }}</small>
              </button>
            </div>

            <div class="slots" role="group" aria-label="Pilih jam">
              <button
                v-for="s in slotsForSelectedDay"
                :key="s.id"
                type="button"
                class="slot"
                :aria-pressed="selectedSlotId === s.id"
                :disabled="s.available <= 0"
                @click="selectedSlotId = s.id"
              >
                <b>{{ formatSlotTimeRange(s) }}</b>
                <span class="cap" aria-hidden="true">
                  <i
                    v-for="k in Number(s.capacity || 6)"
                    :key="k"
                    :class="{ free: k > Number(s.used_count || 0) }"
                  ></i>
                </span>
                <small>
                  {{ s.available <= 0 ? "Penuh" : s.available === 1 ? "Sisa 1 — segera" : `Sisa ${s.available}` }}
                </small>
              </button>
            </div>

            <p class="text-xs text-[#5C7570]">
              Sisa kapasitas diperbarui langsung. Jika slot habis saat Anda menekan pesan, kami tampilkan pilihan terbaru.
            </p>
          </template>
        </div>
      </form>

      <!-- RIGHT STICKY SUMMARY CARD -->
      <aside class="w-card summary" aria-labelledby="sumTitle">
        <h2 id="sumTitle" class="text-2xl font-extrabold tracking-tight text-[#0B1F1C]">Ringkasan</h2>

        <div class="mt-3">
          <div class="sum-row"><span>Atas nama</span><b>{{ accountLabel }}</b></div>
          <div class="sum-row"><span>Slot</span><b>{{ selectedSlotText }}</b></div>
          <div class="sum-row"><span>Perkiraan</span><b class="num">{{ formatLiter(estimatedL) }} L</b></div>
          <div class="sum-row"><span>Tarif</span><b>Rp{{ cashPerL.toLocaleString("id-ID") }}/L · {{ ptsPerL }} poin/L</b></div>
        </div>

        <div class="rate-lock">
          <Lock class="h-4 w-4 shrink-0 mt-0.5" />
          <span>Tarif disalin ke setoran saat dipesan. Jika tarif berubah sebelum Anda konfirmasi, kami tampilkan ulang.</span>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div class="rounded-2xl bg-[#0F766E]/12 p-3.5">
            <small class="block text-xs font-bold text-[#5C7570]">Estimasi saldo</small>
            <div class="mt-1 text-xl font-extrabold text-[#0B1F1C]">Rp{{ estCash.toLocaleString("id-ID") }}</div>
          </div>
          <div class="rounded-2xl bg-[#FEF3C7] p-3.5">
            <small class="block text-xs font-bold text-[#5C7570]">Estimasi poin</small>
            <div class="mt-1 text-xl font-extrabold text-[#0B1F1C]">{{ estPoints }}</div>
          </div>
        </div>

        <p class="my-4 text-xs text-[#5C7570]">Insentif final mengikuti liter yang lolos pemeriksaan petugas.</p>

        <button
          type="button"
          class="book-btn"
          :disabled="busy || !selectedSlotId || estimatedL < minL || !addressStreet.trim()"
          @click="submitDeposit"
        >
          {{ busy ? "Mengunci slot…" : "Pesan penjemputan" }}
        </button>

        <p class="mt-2.5 text-center text-xs text-[#5C7570]">Bisa dibatalkan sampai petugas berangkat.</p>
      </aside>
    </div>

    <!-- LIVE DEPOSITS HISTORY BELOW WIZARD -->
    <section class="w-card mt-6">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-[#0B1F1C]">Riwayat &amp; Status Setoran Anda</h2>
        <span class="rounded-full bg-[#D5EDE6] px-3 py-1 text-[11px] font-extrabold text-[#0B1F1C]">{{ deposits.length }} setoran</span>
      </div>

      <div v-if="deposits.length === 0" class="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-[#5C7570]">
        Belum ada riwayat setoran. Pilih hari dan slot di atas untuk menjadwalkan penjemputan pertama Anda.
      </div>

      <div v-else class="grid gap-3 md:grid-cols-2">
        <div v-for="d in deposits" :key="d.id" class="rounded-2xl border border-slate-200/80 bg-[#F3F5EF]/80 p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-sm font-extrabold text-[#0B1F1C]">{{ d.zone_name }}</span>
              <span class="rounded-full bg-[#D5EDE6] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#0F766E]">{{ d.status }}</span>
            </div>
            <span class="font-mono text-xs font-bold text-[#0B1F1C]">
              Est. {{ Number(d.estimated_l).toFixed(1) }} L
              <template v-if="d.accepted_l"> · Diterima {{ Number(d.accepted_l).toFixed(1) }} L</template>
            </span>
          </div>
          <div class="mt-2 flex items-center gap-1.5 text-xs text-[#5C7570]">
            <MapPin class="h-3.5 w-3.5 shrink-0" /> {{ d.address_private }}
          </div>
          <div v-if="d.status === 'awaiting_approval' || ['requested', 'assigned'].includes(d.status)" class="mt-3 flex flex-wrap gap-2">
            <button v-if="d.status === 'awaiting_approval'" @click="approve(d.id)" class="inline-flex items-center gap-1 rounded-full bg-[#0F766E] px-4 py-1.5 text-xs font-bold text-white cursor-pointer">
              <CheckCircle2 class="h-3.5 w-3.5" /> Setujui &amp; Kreditkan
            </button>
            <button v-if="['requested', 'assigned'].includes(d.status)" @click="cancel(d.id)" class="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-800 cursor-pointer">
              <XCircle class="h-3.5 w-3.5" /> Batalkan
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.setor-page {
  --jungle: #0f766e;
  --tropical: #14b8a6;
  --forest: #0f2e2a;
  --eggshell: var(--jk-tile-soft);
  --ink: var(--jk-ink);
  --ink-3: var(--jk-ink-3);
  --line-strong: var(--jk-line-strong);
}

.wizard {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.w-card {
  background: var(--jk-tile);
  backdrop-filter: blur(14px);
  border: 1px solid var(--jk-tile-border);
  border-radius: 28px;
  padding: 28px;
  display: grid;
  gap: 28px;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 14px 36px -22px rgba(11, 31, 28, 0.35);
}

.progress {
  display: flex;
  gap: 8px;
}
.progress span {
  flex: 1;
  height: 6px;
  border-radius: 99px;
  background: rgba(11, 31, 28, 0.1);
  transition: background 0.3s ease;
}
.progress span.on {
  background: var(--jungle);
}

.block {
  display: grid;
  gap: 16px;
}
.block h2 {
  font-size: 20px;
  font-weight: 800;
  color: var(--ink);
  display: flex;
  gap: 10px;
  align-items: center;
}
.block h2 .n {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--jungle);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 14px;
}

.acct {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.opt {
  display: flex;
  gap: 14px;
  align-items: center;
  text-align: left;
  padding: 16px 18px;
  border-radius: 18px;
  border: 2px solid var(--line-strong);
  background: var(--jk-tile-solid);
  cursor: pointer;
  transition: all 0.2s ease;
}
.opt .ic {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: var(--eggshell);
  color: var(--jungle);
  flex: none;
}
.opt b {
  display: block;
  font-size: 15px;
  font-weight: 800;
  color: var(--ink);
}
.opt small {
  display: block;
  font-size: 12px;
  color: var(--ink-3);
  font-weight: 600;
}
.opt.checked {
  border-color: var(--jungle);
  background: rgba(213, 237, 230, 0.35);
}
.opt.checked .ic {
  background: var(--jungle);
  color: #fff;
}
.opt.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.field {
  display: grid;
  gap: 6px;
}
.field label {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--jk-ink-2);
}
.w-input {
  width: 100%;
  min-height: 48px;
  padding: 12px 16px;
  border-radius: 16px;
  border: 1.5px solid var(--line-strong);
  background: var(--jk-input-bg);
  color: var(--ink);
  font-weight: 600;
  font-size: 14.5px;
}
.w-input:focus {
  outline: none;
  border-color: var(--tropical);
  box-shadow: 0 0 0 4px rgba(20, 184, 166, 0.2);
}

.g-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.stepper {
  display: flex;
  align-items: center;
  border: 1.5px solid var(--line-strong);
  border-radius: 16px;
  background: var(--jk-input-bg);
  overflow: hidden;
}
.stepper button {
  width: 48px;
  height: 48px;
  border: 0;
  background: transparent;
  cursor: pointer;
  display: grid;
  place-items: center;
  color: var(--ink);
}
.stepper button:hover {
  background: var(--eggshell);
}
.stepper input {
  flex: 1;
  border: 0;
  text-align: center;
  font-size: 20px;
  font-weight: 800;
  color: var(--ink);
  min-width: 0;
  height: 48px;
}
.stepper input:focus {
  outline: none;
}

.days {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.day {
  min-width: 74px;
  min-height: 76px;
  border-radius: 16px;
  border: 1.5px solid var(--line-strong);
  background: var(--jk-tile-solid);
  display: grid;
  place-items: center;
  align-content: center;
  gap: 2px;
  cursor: pointer;
  font-weight: 700;
  color: var(--ink);
  transition: all 0.2s ease;
}
.day small {
  font-size: 12px;
  color: var(--ink-3);
  font-weight: 700;
}
.day b {
  font-size: 22px;
}
.day[aria-pressed="true"] {
  background: var(--forest);
  color: var(--eggshell);
  border-color: var(--forest);
}
.day[aria-pressed="true"] small {
  color: #8fc0a9;
}

.slots {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.slot {
  border-radius: 16px;
  border: 1.5px solid var(--line-strong);
  background: var(--jk-tile-solid);
  padding: 14px;
  text-align: left;
  cursor: pointer;
  display: grid;
  gap: 8px;
  min-height: 90px;
  transition: all 0.2s ease;
}
.slot:hover:not([disabled]) {
  border-color: var(--jungle);
}
.slot b {
  font-size: 15px;
  color: var(--ink);
}
.slot .cap {
  display: flex;
  gap: 3px;
}
.slot .cap i {
  flex: 1;
  height: 5px;
  border-radius: 4px;
  background: var(--jungle);
}
.slot .cap i.free {
  background: rgba(11, 31, 28, 0.12);
}
.slot small {
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
}
.slot[aria-pressed="true"] {
  border-color: var(--jungle);
  background: rgba(213, 237, 230, 0.35);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.2);
}
.slot[disabled] {
  cursor: not-allowed;
  opacity: 0.55;
  background: repeating-linear-gradient(-45deg, #fff 0 8px, rgba(11, 31, 28, 0.04) 8px 16px);
}

.summary {
  position: sticky;
  top: 96px;
  gap: 0;
}
.sum-row {
  display: flex;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px dashed var(--line-strong);
  font-size: 14.5px;
  gap: 12px;
}
.sum-row span {
  color: var(--ink-3);
  font-weight: 600;
}
.sum-row b {
  text-align: right;
  color: var(--ink);
}

.rate-lock {
  display: flex;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background: rgba(20, 184, 166, 0.15);
  color: #0f5f57;
  font-size: 13px;
  font-weight: 600;
  margin: 16px 0;
}

.book-btn {
  width: 100%;
  min-height: 48px;
  border-radius: 999px;
  border: 0;
  cursor: pointer;
  font-size: 15px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, #14b8a6, #0f766e);
  box-shadow: 0 10px 22px -10px rgba(15, 118, 110, 0.75);
  transition: transform 0.2s, opacity 0.2s;
}
.book-btn:hover:not([disabled]) {
  transform: translateY(-2px);
}
.book-btn[disabled] {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 1000px) {
  .wizard {
    grid-template-columns: 1fr;
  }
  .summary {
    position: static;
  }
}
@media (max-width: 600px) {
  .acct,
  .g-2,
  .slots {
    grid-template-columns: 1fr;
  }
}
</style>
