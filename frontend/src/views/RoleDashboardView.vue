<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import ImpactCertificateModal from "../components/ImpactCertificateModal.vue";
import {
  ChevronUp,
  ChevronDown,
  ArrowUpRight,
  Check,
  Plus,
} from "lucide-vue-next";

const auth = useAuthStore();
const ui = useUiStore();
const router = useRouter();

const dashboard = ref<any>(null);
const loading = ref(true);
const error = ref("");
const showCertModal = ref(false);

const scanText = ref("Memindai");
let scanTimer: ReturnType<typeof setTimeout> | null = null;

function triggerScan() {
  scanText.value = "Memindai";
  if (scanTimer) clearTimeout(scanTimer);
  scanTimer = setTimeout(() => {
    scanText.value = "Level stabil";
  }, 1600);
}

interface TankView {
  name: string;
  short: string;
  vol: number;
  cap: number;
  /** Dua keterangan di samping tangki: sensor (contoh) atau data tanki asli. */
  a1: { label: string; value: string };
  a2: { label: string; value: string };
  lcdTemp: string;
}

// Tangki contoh untuk peran yang tidak punya tanki sendiri (rumah tangga, UMKM, kurir).
const demoTanks: TankView[] = [
  { name: "TK-01 · Air Tawar", short: "TK-01", vol: 146.5, cap: 200, a1: { label: "Kadar air", value: "0,4 %" }, a2: { label: "Suhu puncak", value: "31,4 °C" }, lcdTemp: "31.4°" },
  { name: "TK-02 · Lolong", short: "TK-02", vol: 58.25, cap: 200, a1: { label: "Kadar air", value: "0,3 %" }, a2: { label: "Suhu puncak", value: "29,8 °C" }, lcdTemp: "29.8°" },
  { name: "TK-03 · Jati", short: "TK-03", vol: 181.0, cap: 200, a1: { label: "Kadar air", value: "0,5 %" }, a2: { label: "Suhu puncak", value: "32,1 °C" }, lcdTemp: "32.1°" },
];

// Fasilitas & admin melihat tanki asli yang dikelola di /fasilitas.
const canManageTanks = computed(() => auth.is("facility") || auth.is("admin"));
const realTanks = ref<TankView[]>([]);
const usingRealTanks = computed(() => realTanks.value.length > 0);
const tanks = computed(() => (usingRealTanks.value ? realTanks.value : demoTanks));

async function loadRealTanks() {
  if (!canManageTanks.value) {
    realTanks.value = [];
    return;
  }
  try {
    const res = await apiFetch<{ tanks: any[] }>("/facility/tanks");
    realTanks.value = (res.tanks || [])
      .filter((t) => t.active)
      .map((t, i) => {
        const vol = Number(t.stored_l);
        const cap = Number(t.capacity_l);
        const short = `TK-${String(i + 1).padStart(2, "0")}`;
        return {
          name: `${short} · ${t.name}`,
          short,
          vol,
          cap,
          a1: { label: "Sisa ruang", value: `${formatIdNum(cap - vol)} L` },
          a2: { label: "Lokasi", value: String(t.address || t.processor_name || "—").split(",")[0] },
          lcdTemp: `${Math.round((vol / cap) * 100)}%`,
        };
      });
    if (tankIdx.value >= tanks.value.length) tankIdx.value = 0;
  } catch {
    realTanks.value = [];
  }
}

const tankIdx = ref(0);
/** Angka skala di dinding tangki, mengikuti kapasitas tangki yang tampil. */
const scaleMark = (f: number) => {
  const v = activeTank.value.cap * f;
  return v >= 1000 ? `${formatIdNum(v / 1000)}rb` : formatIdNum(v, 0);
};
const activeTank = computed(() => tanks.value[tankIdx.value] || tanks.value[0]);
const tankPct = computed(() => Math.min(1, Math.max(0.05, activeTank.value.vol / activeTank.value.cap)));
const oilTranslateY = computed(() => Math.round(350 - tankPct.value * 220 - 142));
const ringDashOffset = computed(() => 238.8 * (1 - tankPct.value));

function switchTank(delta: number) {
  tankIdx.value = (tankIdx.value + delta + tanks.value.length) % tanks.value.length;
  triggerScan();
}

const roleKey = computed(() => dashboard.value?.activeRole?.key || "household");
const isDonorRole = computed(() => ["household", "umkm"].includes(roleKey.value));
const isCollectorRole = computed(() => roleKey.value === "courier");

const firstName = computed(() => String(auth.actor?.display_name || "Pengguna").split(" ")[0]);

const donorLiters = computed(() => {
  const kpi0 = dashboard.value?.kpis?.[0];
  const liters = kpi0?.suffix?.includes("L") ? Number(kpi0.value || 0) : 19;
  return liters > 0 ? liters : 19;
});

function formatIdNum(val: number, maxDec = 1) {
  return Number(val || 0).toLocaleString("id-ID", {
    minimumFractionDigits: maxDec === 1 && Number(val) % 1 !== 0 ? 1 : 0,
    maximumFractionDigits: 2,
  });
}

function formatKpiText(kpi: any) {
  if (!kpi) return "-";
  const val = Number(kpi.value || 0).toLocaleString("id-ID", {
    minimumFractionDigits: kpi.decimals || 0,
    maximumFractionDigits: kpi.decimals || 0,
  });
  return `${kpi.prefix || ""}${val}${kpi.suffix || ""}`;
}

const reportRoute = computed(() => {
  if (isCollectorRole.value) return "/kurir";
  if (roleKey.value === "facility") return "/fasilitas";
  if (isDonorRole.value) return "/dompet";
  return "/admin";
});

const chartMode = ref<"hourly" | "monthly">("hourly");
const selectedBarIdx = ref<number | null>(null);

const hourlySeries = [
  { label: "08.00", value: 34.1 },
  { label: "10.00", value: 60.3 },
  { label: "12.00", value: 40.3 },
  { label: "14.00", value: 82.7 },
  { label: "16.00", value: 45.4 },
];

const chartItems = computed(() => {
  if (chartMode.value === "monthly" && dashboard.value?.usageSeries?.labels?.length) {
    const labels: string[] = dashboard.value.usageSeries.labels.slice(-5);
    const vals: number[] = dashboard.value.usageSeries.primary.slice(-5).map((v: any) => Number(v) || 0);
    return labels.map((l, i) => ({ label: l, value: vals[i] ?? 0 }));
  }
  return hourlySeries;
});

const chartPeakVal = computed(() => Math.max(...chartItems.value.map((x) => x.value), 1));
const chartMaxAxis = computed(() => Math.max(chartPeakVal.value * 1.15, 10));

const chartDisplayVal = computed(() => {
  if (selectedBarIdx.value !== null && chartItems.value[selectedBarIdx.value]) {
    return chartItems.value[selectedBarIdx.value].value;
  }
  const avg = chartItems.value.reduce((s, x) => s + x.value, 0) / Math.max(chartItems.value.length, 1);
  return avg;
});

const chartDisplayLabel = computed(() => {
  if (selectedBarIdx.value !== null && chartItems.value[selectedBarIdx.value]) {
    return chartMode.value === "hourly"
      ? `Slot ${chartItems.value[selectedBarIdx.value].label}`
      : `Bulan ${chartItems.value[selectedBarIdx.value].label}`;
  }
  return chartMode.value === "hourly" ? "Rata-rata per slot" : "Rata-rata per bulan";
});

function toggleChartMode() {
  chartMode.value = chartMode.value === "hourly" ? "monthly" : "hourly";
  selectedBarIdx.value = null;
}

const fallbackLogs = [
  {
    id: "fb-1",
    title: "Warung Rasa Minang",
    detail: "12,25 L · Dikreditkan",
    done: true,
    icon: "/icons/umkm.webp",
    to: "/setor/baru",
  },
  {
    id: "fb-2",
    title: "RM Sari Bundo",
    detail: "9,75 L · Dikreditkan",
    done: true,
    icon: "/icons/store.webp",
    to: "/setor/baru",
  },
  {
    id: "fb-3",
    title: "Rumah tangga · Ibu N.",
    detail: "± 6 L · Menunggu ukur",
    done: false,
    icon: "/icons/household.webp",
    to: "/kurir",
  },
];

const iconCycle = ["/icons/umkm.webp", "/icons/household.webp", "/icons/courier.webp"];

const logRows = computed(() => {
  const live = (dashboard.value?.recentActivity || []).map((item: any, idx: number) => {
    const s = String(item.status || "").toLowerCase();
    const done = ["credited", "paid", "used", "received", "active", "verified"].includes(s);
    const detail = item.amountLabel ? `${item.amountLabel} · ${item.detail}` : item.detail;
    return {
      id: item.id,
      title: item.title,
      detail,
      done,
      icon: iconCycle[idx % iconCycle.length],
      to: reportRoute.value,
    };
  });

  const q = ui.searchQuery.trim().toLowerCase();
  if (q) {
    return [...live, ...fallbackLogs]
      .filter((r) => r.title.toLowerCase().includes(q) || r.detail.toLowerCase().includes(q))
      .slice(0, 3);
  }

  const combined = [...live];
  for (const fb of fallbackLogs) {
    if (combined.length >= 3) break;
    combined.push(fb);
  }
  return combined.slice(0, 3);
});

const totalActivityCount = computed(() => {
  const liveLen = (dashboard.value?.recentActivity || []).length;
  return liveLen > 0 ? Math.max(liveLen, 32) : 32;
});

function handleDownloadAction() {
  if (isDonorRole.value) {
    showCertModal.value = true;
  } else {
    router.push(reportRoute.value);
  }
}

watch(() => ui.certTrigger, handleDownloadAction);

async function loadDashboard() {
  loading.value = true;
  error.value = "";
  try {
    dashboard.value = await apiFetch("/usage-dashboard");
  } catch (err: any) {
    error.value = err?.message || "Gagal memuat dashboard";
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  if (!auth.isAuthenticated) {
    router.push("/masuk");
    return;
  }
  triggerScan();
  await Promise.all([loadDashboard(), loadRealTanks()]);
});

watch(
  () => auth.actor?.id,
  (id) => {
    if (id) loadDashboard();
  }
);

onBeforeUnmount(() => {
  if (scanTimer) clearTimeout(scanTimer);
});
</script>

<template>
  <div class="dasbor-inner">
    <div v-if="error" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
      {{ error }}
    </div>

    <!-- DESKTOP & TABLET 4-COLUMN BENTO -->
    <div class="d-bento-wrap">
      <div class="bento">
        <!-- LEFT 2 COLS x 2 ROWS: TANK STAGE -->
        <div class="tank-col">
          <section class="tank-stage" aria-label="Tangki penampungan">
            <span class="scan-chip">
              <span>{{ scanText }}</span>
              <span class="spinner" aria-hidden="true"></span>
            </span>
            <div class="scanline" aria-hidden="true"></div>

            <svg class="tank-svg" viewBox="0 0 260 440" role="img" aria-label="Tangki penampungan jelantah">
              <defs>
                <clipPath id="tk-win"><rect x="92" y="130" width="64" height="220" rx="12" /></clipPath>
              </defs>
              <!-- Tangki sederhana: badan, tutup, kaki, dan jendela level minyak -->
              <ellipse cx="130" cy="418" rx="96" ry="10" fill="rgba(11,31,28,.12)" />
              <g fill="#7E8C86">
                <rect x="74" y="370" width="14" height="44" rx="4" />
                <rect x="172" y="370" width="14" height="44" rx="4" />
              </g>
              <path d="M58 100 Q130 44 202 100 Z" fill="#D5DED9" stroke="#A9B6B0" stroke-width="2" />
              <rect x="120" y="56" width="20" height="12" rx="3" fill="#A9B6B0" />
              <rect x="58" y="96" width="144" height="282" rx="16" fill="#E8EEEA" stroke="#A9B6B0" stroke-width="2" />
              <rect x="88" y="126" width="72" height="228" rx="16" fill="#FFFFFF" stroke="#A9B6B0" stroke-width="2" />
              <rect x="92" y="130" width="64" height="220" rx="12" fill="#F4F6F2" />
              <g clip-path="url(#tk-win)">
                <g class="oil-lvl" :style="{ transform: `translateY(${oilTranslateY}px)` }">
                  <path class="tw-f" d="M60 142 Q76 136 92 142 T124 142 T156 142 T188 142 T220 142 T252 142 V420 H60Z" fill="#F2A33A" />
                </g>
              </g>
              <g font-family="Plus Jakarta Sans, sans-serif" font-size="8" font-weight="700" fill="#6B7A73">
                <text x="166" y="140">{{ scaleMark(1) }}L</text>
                <text x="166" y="196">{{ scaleMark(0.75) }}</text>
                <text x="166" y="250">{{ scaleMark(0.5) }}</text>
                <text x="166" y="304">{{ scaleMark(0.25) }}</text>
                <text x="166" y="348">0</text>
              </g>
              <rect x="92" y="104" width="64" height="16" rx="4" fill="#0F2E2A" />
              <text x="124" y="115.5" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8" font-weight="800" fill="#F3F5EF">
                {{ activeTank.short }}
              </text>
            </svg>

            <!-- Sensor callouts -->
            <button type="button" class="node" style="left: 24%; top: 30%" :aria-label="activeTank.a1.label" @click="triggerScan"></button>
            <div class="callout co-water">
              <span>{{ activeTank.a1.label }}</span>
              <b :class="{ long: activeTank.a1.value.length > 12 }" :title="activeTank.a1.value">{{ activeTank.a1.value }}</b>
            </div>

            <button type="button" class="node" style="right: 26%; top: 61%" :aria-label="activeTank.a2.label" @click="triggerScan"></button>
            <div class="callout co-temp">
              <span>{{ activeTank.a2.label }}</span>
              <b class="num" :class="{ long: activeTank.a2.value.length > 12 }" :title="activeTank.a2.value">{{ activeTank.a2.value }}</b>
            </div>

            <div class="vol-card">
              <small>Volume tangki</small>
              <b class="num">{{ formatIdNum(activeTank.vol) }} L</b>
            </div>

            <div class="tank-switch">
              <button type="button" aria-label="Tangki sebelumnya" @click="switchTank(-1)">
                <ChevronUp class="h-4 w-4" />
              </button>
              <button type="button" aria-label="Tangki berikutnya" @click="switchTank(1)">
                <ChevronDown class="h-4 w-4" />
              </button>
            </div>

            <div class="tank-name">
              <b>{{ activeTank.name }}</b>
              <small>Kapasitas {{ formatIdNum(activeTank.cap) }} L · {{ Math.round(tankPct * 100) }}%</small>
              <router-link v-if="canManageTanks" to="/fasilitas" class="tank-edit">
                {{ usingRealTanks ? "Ubah tanki" : "Tambah tanki asli" }}
              </router-link>
            </div>
          </section>

        </div>

        <!-- TOP RIGHT 2 COLS: BAR CHART TILE -->
        <section class="tile chart-tile" aria-labelledby="chT">
          <div class="head">
            <div>
              <h2 id="chT">{{ chartMode === "hourly" ? "Liter terkumpul per jam" : dashboard?.usageSeries?.title || "Tren Volume 6 Bulan" }}</h2>
              <p class="sub">
                {{
                  chartMode === "hourly"
                    ? "Volume diterima petugas untuk menentukan slot penjemputan paling efisien"
                    : `${dashboard?.usageSeries?.primaryLabel || "Volume"} · data langsung dari database`
                }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" class="pill mode-pill" @click="toggleChartMode">
                {{ chartMode === "hourly" ? "Per jam" : "6 Bulan" }}
              </button>
              <span class="pill"><span class="sq"></span>Sistem normal</span>
            </div>
          </div>

          <div class="avg">
            <b class="num">
              {{ formatIdNum(chartDisplayVal) }}<small> {{ chartMode === "hourly" ? "L" : dashboard?.usageSeries?.unit || "L" }}</small>
            </b>
            <p>{{ chartDisplayLabel }}</p>
            <router-link class="report-btn" :to="reportRoute">
              Lihat laporan <ArrowUpRight class="h-3.5 w-3.5" />
            </router-link>
          </div>

          <div class="bars" role="img" aria-label="Grafik batang liter terkumpul">
            <button
              v-for="(bar, idx) in chartItems"
              :key="bar.label"
              type="button"
              class="bcol"
              :class="{
                first: idx === 0,
                peak: bar.value === chartPeakVal,
                sel: selectedBarIdx === idx,
              }"
              @click="selectedBarIdx = selectedBarIdx === idx ? null : idx"
            >
              <span class="val num">{{ formatIdNum(bar.value) }}</span>
              <span
                class="b"
                :style="{
                  height: `${Math.max(12, (bar.value / chartMaxAxis) * 100)}%`,
                  animationDelay: `${0.1 + idx * 0.08}s`,
                }"
              ></span>
              <span class="lbl">{{ bar.label }}</span>
            </button>
          </div>
        </section>

        <!-- BOTTOM RIGHT 2 COLS: LOG SETORAN -->
        <section class="tile log-tile" aria-labelledby="lgT">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 id="lgT">Log setoran</h2>
            <span class="pill">{{ totalActivityCount }} total</span>
          </div>

          <div v-if="logRows.length === 0" class="mt-4 rounded-2xl border border-dashed border-[var(--jk-line-strong)] p-5 text-center text-xs text-[var(--jk-ink-3)]">
            Tidak ada log yang cocok dengan "{{ ui.searchQuery }}".
          </div>

          <div v-else class="log">
            <router-link v-for="row in logRows" :key="row.id" :to="row.to" class="log-item">
              <span class="th"><img :src="row.icon" alt="" /></span>
              <div class="min-w-0 flex-1">
                <b class="truncate">{{ row.title }}</b>
                <small class="block truncate">{{ row.detail }}</small>
              </div>
              <span v-if="row.done" class="ok-dot" aria-label="Selesai"><Check class="h-3.5 w-3.5" /></span>
              <span v-else class="wait-dot" aria-label="Menunggu"></span>
            </router-link>
          </div>
        </section>

      </div>
    </div>

    <!-- MOBILE VIEW (<760px) -->
    <div class="m-view" aria-label="Dasbor seluler">
      <div class="mb-4 flex items-center justify-between">
        <div>
          <small class="block text-xs font-semibold text-[var(--jk-ink-3)]">{{ dashboard?.activeRole?.label || "Penyetor" }}</small>
          <h2 class="text-xl font-extrabold text-[var(--jk-ink)]">Halo, {{ firstName }}!</h2>
        </div>
        <span class="pill"><span class="sq"></span>Sistem normal</span>
      </div>

      <section class="m-tank" aria-label="Tangki penampungan">
        <div class="m-level" :aria-label="`Terisi ${Math.round(tankPct * 100)} persen`">
          <svg viewBox="0 0 92 92" aria-hidden="true">
            <circle cx="46" cy="46" r="38" fill="#fff" stroke="rgba(11,31,28,.08)" stroke-width="8" />
            <circle
              cx="46"
              cy="46"
              r="38"
              fill="none"
              stroke="#F08A1C"
              stroke-width="8"
              stroke-linecap="round"
              stroke-dasharray="238.8"
              :stroke-dashoffset="ringDashOffset"
              style="transition: stroke-dashoffset 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)"
            />
          </svg>
          <b class="num">{{ Math.round(tankPct * 100) }}%</b>
          <small>{{ activeTank.short }}</small>
        </div>

        <span class="scan-chip" style="left: auto; right: 14px; transform: none; top: 16px; padding: 7px 12px; font-size: 12.5px">
          <span>{{ scanText }}</span>
          <span class="spinner" aria-hidden="true"></span>
        </span>
        <div class="scanline" aria-hidden="true"></div>

        <svg class="tank-svg" viewBox="0 0 260 440" role="img" aria-label="Tangki penampungan jelantah">
          <defs>
            <clipPath id="tkm-win"><rect x="92" y="130" width="64" height="220" rx="12" /></clipPath>
          </defs>
          <!-- Tangki sederhana: badan, tutup, kaki, dan jendela level minyak -->
          <ellipse cx="130" cy="418" rx="96" ry="10" fill="rgba(11,31,28,.12)" />
          <g fill="#7E8C86">
            <rect x="74" y="370" width="14" height="44" rx="4" />
            <rect x="172" y="370" width="14" height="44" rx="4" />
          </g>
          <path d="M58 100 Q130 44 202 100 Z" fill="#D5DED9" stroke="#A9B6B0" stroke-width="2" />
          <rect x="120" y="56" width="20" height="12" rx="3" fill="#A9B6B0" />
          <rect x="58" y="96" width="144" height="282" rx="16" fill="#E8EEEA" stroke="#A9B6B0" stroke-width="2" />
          <rect x="88" y="126" width="72" height="228" rx="16" fill="#FFFFFF" stroke="#A9B6B0" stroke-width="2" />
          <rect x="92" y="130" width="64" height="220" rx="12" fill="#F4F6F2" />
          <g clip-path="url(#tkm-win)">
            <g class="oil-lvl" :style="{ transform: `translateY(${oilTranslateY}px)` }">
              <path class="tw-f" d="M60 142 Q76 136 92 142 T124 142 T156 142 T188 142 T220 142 T252 142 V420 H60Z" fill="#F2A33A" />
            </g>
          </g>
          <g font-family="Plus Jakarta Sans, sans-serif" font-size="8" font-weight="700" fill="#6B7A73">
            <text x="166" y="140">{{ scaleMark(1) }}L</text>
            <text x="166" y="196">{{ scaleMark(0.75) }}</text>
            <text x="166" y="250">{{ scaleMark(0.5) }}</text>
            <text x="166" y="304">{{ scaleMark(0.25) }}</text>
            <text x="166" y="348">0</text>
          </g>
          <rect x="92" y="104" width="64" height="16" rx="4" fill="#0F2E2A" />
          <text x="124" y="115.5" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="8" font-weight="800" fill="#F3F5EF">
            {{ activeTank.short }}
          </text>
        </svg>

        <div class="vol-card" style="left: auto; right: 14px">
          <small>Volume</small>
          <b class="num">{{ formatIdNum(activeTank.vol) }} L</b>
        </div>
        <div class="tank-switch" style="top: auto; bottom: 16px; right: auto; left: 16px; display: flex">
          <button type="button" aria-label="Tangki sebelumnya" @click="switchTank(-1)"><ChevronUp class="h-4 w-4 -rotate-90" /></button>
          <button type="button" aria-label="Tangki berikutnya" @click="switchTank(1)"><ChevronDown class="h-4 w-4 -rotate-90" /></button>
        </div>
      </section>

      <div class="m-chips">
        <div class="m-chip dark"><small>{{ activeTank.a2.label }}</small><b class="num">{{ activeTank.a2.value }}</b></div>
        <div class="m-chip"><small>{{ activeTank.a1.label }}</small><b class="num">{{ activeTank.a1.value }}</b></div>
      </div>

      <section class="m-card">
        <div class="flex items-center justify-between">
          <h2>Liter per jam</h2>
          <button type="button" class="pill mode-pill" @click="toggleChartMode">{{ chartMode === "hourly" ? "Per jam" : "6 Bulan" }}</button>
        </div>
        <div class="m-bars">
          <button
            v-for="(bar, idx) in chartItems"
            :key="bar.label"
            type="button"
            class="bcol"
            :class="{ first: idx === 0, peak: bar.value === chartPeakVal }"
          >
            <span class="val num">{{ formatIdNum(bar.value) }}</span>
            <span class="b" :style="{ height: `${Math.max(12, (bar.value / chartMaxAxis) * 100)}%` }"></span>
            <span class="lbl">{{ bar.label }}</span>
          </button>
        </div>
      </section>

      <section class="m-card">
        <div class="flex items-center justify-between">
          <h2>Log setoran</h2>
          <span class="pill">{{ totalActivityCount }}</span>
        </div>
        <div class="log">
          <router-link v-for="row in logRows" :key="row.id" :to="row.to" class="log-item">
            <span class="th"><img :src="row.icon" alt="" /></span>
            <div class="min-w-0 flex-1">
              <b class="truncate">{{ row.title }}</b>
              <small class="block truncate">{{ row.detail }}</small>
            </div>
            <span v-if="row.done" class="ok-dot"><Check class="h-3.5 w-3.5" /></span>
            <span v-else class="wait-dot"></span>
          </router-link>
        </div>
      </section>

      <div class="m-cta">
        <router-link v-if="isDonorRole" to="/setor/baru" class="m-btn-primary"><Plus class="h-4 w-4" /> Setor</router-link>
        <router-link :to="reportRoute" class="m-btn-ghost">Laporan</router-link>
      </div>
    </div>

    <ImpactCertificateModal
      v-if="dashboard && isDonorRole"
      :open="showCertModal"
      :display-name="auth.actor?.display_name || 'Pengguna JelantahKu'"
      :role-label="dashboard.activeRole.label"
      :org-name="dashboard.activeRole.orgName"
      :primary-metric-label="dashboard.kpis[0]?.label || 'Kontribusi Sirkular'"
      :primary-metric-value="formatKpiText(dashboard.kpis[0])"
      :secondary-metric-label="dashboard.kpis[3]?.label || 'Dampak Lingkungan'"
      :secondary-metric-value="formatKpiText(dashboard.kpis[3])"
      @close="showCertModal = false"
    />
  </div>
</template>

<style scoped>
.dasbor-inner {
  --oil1: #ffb547;
  --oil2: #f08a1c;
  --oil3: #b4530a;
  --tropical: #14b8a6;
  --jungle: #0f766e;
  --forest: #0f2e2a;
  --ease-ios: cubic-bezier(0.32, 0.72, 0, 1);
  --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  color: var(--jk-ink);
}

/* BENTO GRID */
.bento {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 1.08fr) minmax(0, 0.92fr) minmax(0, 0.92fr);
  grid-template-rows: auto auto;
  gap: 16px;
}
.tile {
  background: var(--jk-tile);
  border: 1px solid var(--jk-tile-border);
  border-radius: 26px;
  padding: 20px;
  box-shadow:
    0 10px 30px -18px rgba(11, 31, 28, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.14);
  position: relative;
}
.tile h2 {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--jk-ink);
}
.tile .sub {
  font-size: 13px;
  color: var(--jk-ink-3);
  font-weight: 500;
  margin-top: 4px;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 99px;
  background: var(--jk-pill-bg);
  border: 1px solid var(--jk-line);
  font-size: 12px;
  font-weight: 700;
  color: var(--jk-ink);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  white-space: nowrap;
}
.pill .sq {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: var(--tropical);
}
.mode-pill {
  cursor: pointer;
  border: 1px solid rgba(20, 184, 166, 0.35);
  color: #14b8a6;
  transition: transform 0.2s, background 0.2s;
}
.mode-pill:hover {
  transform: translateY(-1px);
}

/* TANK COLUMN */
.tank-col {
  grid-column: 1 / 3;
  grid-row: 1 / 3;
  display: grid;
  gap: 16px;
}
.tank-stage {
  position: relative;
  min-height: 460px;
  border-radius: 26px;
  overflow: hidden;
  border: 1px solid var(--jk-tile-border);
  background:
    radial-gradient(60% 55% at 50% 55%, rgba(255, 181, 71, 0.24), transparent 70%),
    linear-gradient(180deg, var(--jk-tile), rgba(255, 255, 255, 0.08));
}
.scan-chip {
  position: absolute;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: inline-flex;
  gap: 8px;
  align-items: center;
  padding: 9px 18px;
  border-radius: 12px;
  background: var(--jk-pill-bg);
  border: 1px solid var(--jk-line);
  backdrop-filter: blur(10px);
  font-weight: 700;
  font-size: 13.5px;
  color: var(--jk-ink);
  box-shadow: 0 6px 18px -8px rgba(0, 0, 0, 0.25);
}
.spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px dashed var(--jk-ink-3);
  animation: spin 1.6s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.tank-svg {
  position: absolute;
  left: 50%;
  bottom: 10px;
  height: 90%;
  width: auto;
  transform: translateX(-50%);
  filter: drop-shadow(0 30px 30px rgba(11, 31, 28, 0.25));
  animation: tankHover 6s ease-in-out infinite;
}
@keyframes tankHover {
  50% {
    transform: translateX(-50%) translateY(-8px);
  }
}
.tank-svg .oil-lvl {
  transition: transform 1.2s var(--spring);
}
.tank-svg .tw-f {
  animation: tw 4.2s linear infinite;
}
.tank-svg .tw-b {
  animation: tw 6.8s linear infinite reverse;
}
@keyframes tw {
  to {
    transform: translateX(-64px);
  }
}
.tank-svg .t-bub circle {
  animation: tbub 4.6s ease-in infinite;
}
.tank-svg .t-bub circle:nth-child(2) {
  animation-delay: 1.1s;
}
.tank-svg .t-bub circle:nth-child(3) {
  animation-delay: 2.2s;
}
.tank-svg .t-bub circle:nth-child(4) {
  animation-delay: 3.1s;
}
@keyframes tbub {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  20% {
    opacity: 0.9;
  }
  100% {
    transform: translateY(-160px);
    opacity: 0;
  }
}
.tank-svg .led {
  animation: blink 1.4s steps(2) infinite;
}
.tank-svg .led2 {
  animation: blink 2.2s steps(2) infinite 0.5s;
}
.tank-svg .cap-led {
  animation: capled 2.4s ease-in-out infinite;
}
@keyframes blink {
  50% {
    opacity: 0.25;
  }
}
@keyframes capled {
  50% {
    opacity: 0.45;
  }
}
.tank-svg .side-oil {
  transition:
    y 1.2s var(--spring),
    height 1.2s var(--spring);
}

.scanline {
  position: absolute;
  left: 18%;
  right: 18%;
  height: 70px;
  z-index: 3;
  pointer-events: none;
  background: linear-gradient(180deg, transparent, rgba(20, 184, 166, 0.28) 70%, rgba(20, 184, 166, 0.8) 72%, transparent 74%);
  animation: scanBeam 4.5s var(--ease-ios) infinite;
}
@keyframes scanBeam {
  0% {
    top: 6%;
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    top: 82%;
    opacity: 0;
  }
}

.node {
  position: absolute;
  z-index: 4;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff, rgba(255, 255, 255, 0.35));
  border: 1px solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
  cursor: pointer;
  transition: transform 0.35s var(--spring);
}
.node::after {
  content: "";
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.8);
  animation: nodeRing 2.4s ease-out infinite;
}
@keyframes nodeRing {
  from {
    transform: scale(0.8);
    opacity: 1;
  }
  to {
    transform: scale(1.6);
    opacity: 0;
  }
}
.node:hover {
  transform: scale(1.18);
}

.callout {
  position: absolute;
  z-index: 4;
  /* Jangan sampai teks panjang (mis. lokasi tanki) menutupi ilustrasi tangki. */
  max-width: 24%;
  font-size: 12.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
}
.callout b {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: var(--jk-ink);
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.2;
}
.callout b.long {
  font-size: 15px;
}
.callout::before {
  content: "";
  position: absolute;
  height: 1px;
  background: var(--jk-line-strong);
}
.co-temp {
  right: 5%;
  top: 61%;
}
.co-temp::before {
  right: 100%;
  top: 28px;
  width: 44px;
}
.co-water {
  left: 6%;
  top: 24%;
}
.co-water::before {
  left: 100%;
  top: 28px;
  width: 44px;
}

.vol-card {
  position: absolute;
  left: 16px;
  bottom: 16px;
  z-index: 4;
  background: var(--jk-tile-solid);
  border: 1px solid var(--jk-line);
  border-radius: 18px;
  padding: 12px 16px;
  box-shadow: 0 12px 28px -12px rgba(0, 0, 0, 0.25);
}
.vol-card small {
  font-size: 12px;
  color: var(--jk-ink-3);
  font-weight: 600;
}
.vol-card b {
  display: block;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--jk-ink);
}
.tank-switch {
  position: absolute;
  right: 18px;
  top: 22%;
  z-index: 4;
  display: grid;
  gap: 4px;
  padding: 4px;
  border-radius: 99px;
  background: var(--jk-pill-bg);
  border: 1px solid var(--jk-line);
}
.tank-switch button {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 0;
  background: transparent;
  color: var(--jk-ink);
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background 0.2s;
}
.tank-switch button:hover {
  background: var(--jk-tile-soft);
}
.tank-name {
  position: absolute;
  right: 18px;
  bottom: 18px;
  z-index: 4;
  text-align: right;
}
.tank-name b {
  font-size: 14px;
  color: var(--jk-ink);
}
.tank-name small {
  display: block;
  font-size: 11.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
}
.tank-edit {
  display: inline-block;
  margin-top: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
  color: #0f2e2a;
  background: #c6f432;
}
.tank-edit:focus-visible {
  outline: 2px solid #0f2e2a;
  outline-offset: 2px;
}

/* MATRIKS BATCH */
.chart-tile {
  grid-column: 3 / 5;
  display: grid;
  grid-template-columns: 165px 1fr;
  grid-template-rows: auto 1fr;
  gap: 0 18px;
  min-height: 295px;
}
.chart-tile .head {
  grid-column: 1 / 3;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}
.chart-tile h2 {
  font-size: 26px;
}
.avg {
  align-self: end;
  padding-bottom: 30px;
}
.avg b {
  font-size: 42px;
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
  color: var(--jk-ink);
}
.avg b small {
  font-size: 20px;
}
.avg p {
  font-size: 12.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
  margin: 4px 0 14px;
}
.report-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--jk-ink);
  text-decoration: none;
  background: var(--jk-pill-bg);
  border: 1px solid var(--jk-line);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  transition:
    transform 0.2s var(--spring),
    box-shadow 0.2s;
}
.report-btn:hover {
  transform: translateY(-2px);
}

.bars {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: end;
  gap: 4px;
  height: 100%;
  min-height: 210px;
  padding-top: 22px;
}
.bcol {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: stretch;
  height: 100%;
  cursor: pointer;
  border: 0;
  background: none;
  padding: 0;
}
.bcol .val {
  text-align: center;
  font-weight: 800;
  font-size: 14px;
  color: var(--jk-ink);
  margin-bottom: 6px;
  transition: transform 0.3s var(--spring);
}
.bcol .b {
  border-radius: 6px 6px 0 0;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0.2));
  border-top: 3px solid rgba(255, 255, 255, 0.9);
  transform-origin: bottom;
  animation: barRise 1.1s var(--ease-ios) both;
  transition: filter 0.25s, background 0.3s;
}
:where(html.dark) .bcol .b {
  background: linear-gradient(180deg, rgba(243, 245, 239, 0.22), rgba(243, 245, 239, 0.04));
  border-top-color: rgba(243, 245, 239, 0.45);
}
.bcol .lbl {
  text-align: center;
  font-size: 12px;
  color: var(--jk-ink-3);
  font-weight: 600;
  margin-top: 10px;
}
.bcol:hover .val {
  transform: translateY(-4px);
}
.bcol.first .b {
  background: linear-gradient(180deg, rgba(20, 184, 166, 0.45), rgba(20, 184, 166, 0.08));
  border-top-color: var(--tropical);
}
.bcol.peak .b {
  background: linear-gradient(180deg, rgba(255, 181, 71, 0.55), rgba(255, 181, 71, 0.1));
  border-top-color: var(--oil2);
}
.bcol.sel .b {
  background: linear-gradient(180deg, rgba(15, 118, 110, 0.5), rgba(15, 118, 110, 0.12));
  border-top-color: var(--jungle);
}
@keyframes barRise {
  from {
    transform: scaleY(0);
  }
}

/* LOG TILE */
.log-tile {
  grid-column: 3 / 5;
  min-width: 0;
  overflow: hidden;
}
.log {
  display: grid;
  gap: 4px;
  margin-top: 14px;
  min-width: 0;
}
.log-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px;
  min-width: 0;
  border-radius: 16px;
  text-decoration: none;
  color: inherit;
  transition: background 0.2s, transform 0.3s var(--spring);
}
.log-item:hover {
  background: var(--jk-tile-solid);
  transform: translateX(4px);
}
.log-item .th {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #2a2f2c, #121614);
  flex: none;
}
.log-item .th img {
  width: 28px;
  height: 28px;
  object-fit: contain;
}
.log-item b {
  font-size: 13.5px;
  display: block;
  color: var(--jk-ink);
}
.log-item small {
  font-size: 11.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
}
.ok-dot {
  margin-left: auto;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--tropical);
  color: #fff;
  display: grid;
  place-items: center;
  flex: none;
}
.wait-dot {
  margin-left: auto;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px dashed var(--jk-line-strong);
  flex: none;
}

/* MOBILE VIEW */
.m-view {
  display: none;
}
.m-tank {
  position: relative;
  height: 390px;
  border-radius: 28px;
  overflow: hidden;
  background: radial-gradient(60% 50% at 50% 60%, rgba(255, 181, 71, 0.25), transparent 70%), var(--jk-tile);
  border: 1px solid var(--jk-tile-border);
}
.m-tank .tank-svg {
  height: 84%;
  bottom: 8px;
}
.m-level {
  position: absolute;
  left: 16px;
  top: 16px;
  z-index: 4;
  width: 92px;
  height: 92px;
}
.m-level svg {
  transform: rotate(-90deg);
}
.m-level b {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 20px;
  font-weight: 800;
  color: #0b1f1c;
}
.m-level small {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -18px;
  text-align: center;
  font-size: 11px;
  color: var(--jk-ink-3);
  font-weight: 700;
}
.m-chips {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  margin-top: 14px;
  padding-bottom: 6px;
  scrollbar-width: none;
}
.m-chips::-webkit-scrollbar {
  display: none;
}
.m-chip {
  flex: none;
  min-width: 135px;
  padding: 13px 15px;
  border-radius: 20px;
  background: var(--jk-tile-solid);
  border: 1px solid var(--jk-line);
}
.m-chip small {
  font-size: 11.5px;
  color: var(--jk-ink-3);
  font-weight: 700;
}
.m-chip b {
  display: block;
  font-size: 20px;
  font-weight: 800;
  color: var(--jk-ink);
  margin-top: 2px;
}
.m-chip.dark {
  background: var(--forest);
  color: #f3f5ef;
}
.m-chip.dark b {
  color: #f3f5ef;
}
.m-chip.dark small {
  color: #8fc0a9;
}
.m-card {
  margin-top: 14px;
  padding: 18px;
  border-radius: 24px;
  background: var(--jk-tile);
  border: 1px solid var(--jk-tile-border);
}
.m-card h2 {
  font-size: 18px;
  font-weight: 800;
  color: var(--jk-ink);
}
.m-bars {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
  align-items: end;
  height: 170px;
  margin-top: 14px;
}
.m-cta {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}
.m-btn-primary,
.m-btn-ghost {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}
.m-btn-primary {
  background: linear-gradient(135deg, #14b8a6, #0f766e);
  color: #fff;
}
.m-btn-ghost {
  background: var(--jk-pill-bg);
  color: var(--jk-ink);
  border: 1px solid var(--jk-line-strong);
}

@media (max-width: 760px) {
  .d-bento-wrap {
    display: none;
  }
  .m-view {
    display: block;
  }
}
@media (max-width: 1180px) and (min-width: 761px) {
  .bento {
    grid-template-columns: 1fr 1fr;
  }
  .tank-col {
    grid-column: 1 / 2;
    grid-row: 1 / 3;
  }
  .chart-tile {
    grid-column: 2 / 3;
    grid-template-columns: 1fr;
  }
  .chart-tile .head {
    grid-column: 1;
  }
  .avg {
    padding-bottom: 12px;
  }
  .log-tile {
    grid-column: 2 / 3;
  }
}
</style>
