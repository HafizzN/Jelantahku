<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import SparklineChart from "../components/SparklineChart.vue";
import AreaTrendChart from "../components/AreaTrendChart.vue";
import DonutChart from "../components/DonutChart.vue";
import RadialGauge from "../components/RadialGauge.vue";
import ImpactCertificateModal from "../components/ImpactCertificateModal.vue";
import LiquidBioVessel from "../components/LiquidBioVessel.vue";
import AppIcon from "../components/AppIcon.vue";
import {
  Leaf,
  Truck,
  QrCode,
  Award,
  Plus,
  Sliders,
  RefreshCw,
} from "lucide-vue-next";

const auth = useAuthStore();
const router = useRouter();

const dashboard = ref<any>(null);
const selectedRole = ref<string | undefined>(undefined);
const loading = ref(true);
const error = ref("");
const showCertModal = ref(false);

function formatKpiText(kpi: any) {
  if (!kpi) return "-";
  const val = Number(kpi.value || 0).toLocaleString("id-ID", {
    minimumFractionDigits: kpi.decimals || 0,
    maximumFractionDigits: kpi.decimals || 0,
  });
  return `${kpi.prefix || ""}${val}${kpi.suffix || ""}`;
}

const roleKey = computed(() => dashboard.value?.activeRole?.key || "household");
const isDonorRole = computed(() => ["household", "culinary_owner", "culinary_staff"].includes(roleKey.value));
const isCollectorRole = computed(() => roleKey.value === "collector");
const isMerchantRole = computed(() => roleKey.value === "merchant");
const isOperatorRole = computed(() => ["operator", "finance", "reviewer", "processor"].includes(roleKey.value));

const accentHexMap: Record<string, string> = {
  household: "#4A7C59",
  culinary_owner: "#4A7C59",
  culinary_staff: "#68B0AB",
  collector: "#68B0AB",
  merchant: "#4A7C59",
  processor: "#4A7C59",
  operator: "#4A7C59",
  finance: "#68B0AB",
  reviewer: "#68B0AB",
};

const activeAccentHex = computed(() => accentHexMap[roleKey.value] || "#4A7C59");

const donorLiters = computed(() => {
  const kpi0 = dashboard.value?.kpis?.[0];
  const liters = kpi0?.suffix?.includes("L") ? Number(kpi0.value || 0) : 12.3;
  return Math.max(liters, 0);
});

const impactEquiv = computed(() => {
  const safeL = donorLiters.value;
  return {
    gallons: Math.round((safeL * 1000) / 19),
    trees: Math.max(1, Math.round((safeL * 2.52) / 21)),
    biofuelKm: Math.round(safeL * 0.88 * 35),
  };
});

async function loadDashboard(role?: string) {
  loading.value = true;
  error.value = "";
  try {
    const qs = role ? `?role=${encodeURIComponent(role)}` : "";
    dashboard.value = await apiFetch(`/usage-dashboard${qs}`);
    selectedRole.value = dashboard.value.activeRole.key;
  } catch (err: any) {
    error.value = err?.message || "Gagal memuat dashboard";
  } finally {
    loading.value = false;
  }
}

function statusPillClass(status: string) {
  const s = String(status || "").toLowerCase();
  if (["credited", "paid", "used", "received", "active"].includes(s)) return "bg-[#C8D5B9]/80 text-[#1E3526]";
  if (["assigned", "en_route", "awaiting_approval", "sent", "issued", "held", "processing"].includes(s)) return "bg-[#8FC0A9]/45 text-[#1E3526]";
  if (["requested", "draft", "open"].includes(s)) return "bg-white/80 text-[#3D5B47]";
  return "bg-rose-100 text-rose-800";
}

onMounted(async () => {
  if (!auth.isAuthenticated) {
    router.push("/masuk");
    return;
  }
  await loadDashboard();
});

watch(
  () => auth.actor?.id,
  (id) => {
    if (id) loadDashboard();
  }
);
</script>

<template>
  <div class="mx-auto max-w-[1240px] space-y-6 px-5 py-8 md:px-8">
    <!-- ROLE-TAILORED BOTANICAL HERO -->
    <section
      v-spotlight="{ tilt: false }"
      class="animate-enter bento-organic p-6 sm:p-8 shadow-xl transition-all"
      :class="
        isCollectorRole
          ? 'bg-gradient-to-br from-[#1B3B3A] via-[#2C6B68] to-[#68B0AB] text-[#FAF3DD] border border-[#8FC0A9]/40'
          : isMerchantRole
            ? 'bg-gradient-to-br from-[#233D32] via-[#3A6852] to-[#4A7C59] text-[#FAF3DD] border border-[#C8D5B9]/40'
            : 'wise-card-forest'
      "
    >
      <div class="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-[#8FC0A9] px-3.5 py-1 font-mono text-[11px] font-bold text-[#16291D]">
              <span class="h-1.5 w-1.5 rounded-full bg-[#16291D] live-pulse-dot"></span>
              {{ dashboard?.activeRole?.label || auth.actor?.display_name }}
            </span>
            <span v-if="dashboard?.activeRole?.orgName" class="rounded-full border border-[#FAF3DD]/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#FAF3DD]/90">
              {{ dashboard.activeRole.orgName }}
            </span>
          </div>

          <h1 class="mt-3 text-2xl font-extrabold tracking-tight text-[#FAF3DD] sm:text-3xl">
            Selamat datang, <em class="font-editorial-italic text-[#8FC0A9]">{{ auth.actor?.display_name }}</em>
          </h1>
          <p class="mt-1 max-w-xl text-xs sm:text-sm text-[#C8D5B9]">
            {{ dashboard?.subtitle }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <router-link v-if="isDonorRole" v-magnetic to="/setor/baru" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <Plus class="h-4 w-4" /> Setor Baru
          </router-link>
          <button
            v-if="isDonorRole"
            v-magnetic="0.14"
            @click="showCertModal = true"
            class="flex items-center gap-1.5 rounded-full border border-[#8FC0A9]/65 bg-white/10 px-4 py-2.5 text-xs font-bold text-[#FAF3DD] hover:bg-[#8FC0A9] hover:text-[#16291D] transition cursor-pointer"
          >
            <Award class="h-4 w-4" /> Sertifikat PNG
          </button>

          <router-link v-if="isCollectorRole" v-magnetic to="/petugas" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <Truck class="h-4 w-4" /> Buka Tugas Jemput
          </router-link>
          <router-link v-if="isMerchantRole" v-magnetic to="/merchant" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <QrCode class="h-4 w-4" /> Validasi QR Kasir
          </router-link>
          <router-link v-if="isOperatorRole" v-magnetic to="/operasional" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <Sliders class="h-4 w-4" /> Kelola Operasional
          </router-link>

          <button
            @click="loadDashboard(selectedRole)"
            :disabled="loading"
            class="rounded-full border border-[#FAF3DD]/25 bg-white/10 p-2.5 text-[#FAF3DD] hover:bg-white/20 transition cursor-pointer"
            title="Segarkan"
          >
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          </button>
        </div>
      </div>
    </section>

    <div v-if="error" class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{{ error }}</div>

    <div v-if="loading && !dashboard" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="i in 4" :key="i" class="wise-card h-32 animate-pulse rounded-[24px] p-5"></div>
    </div>

    <template v-else-if="dashboard">
      <!-- 4 INTERACTIVE 3D-SPOTLIGHT KPI CARDS -->
      <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="(kpi, idx) in dashboard.kpis"
          :key="kpi.id"
          v-spotlight
          class="wise-card animate-enter rounded-[26px] p-5"
          :class="`stagger-${idx + 1}`"
        >
          <div class="relative z-10 flex items-center justify-between gap-2">
            <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#C8D5B9]/55 ring-1 ring-[#8FC0A9]/50">
              <AppIcon :name="kpi.icon" :size="26" />
            </div>
            <SparklineChart :data="kpi.sparkline" :color="activeAccentHex" :height="32" />
          </div>

          <div class="relative z-10 mt-3.5 text-xs font-semibold text-[#3D5B47]">{{ kpi.label }}</div>
          <div class="relative z-10 mt-0.5 font-mono text-2xl font-extrabold tracking-tight text-[#1E3526]">
            <AnimatedNumber
              :value="kpi.value"
              :decimals="kpi.decimals || 0"
              :prefix="kpi.prefix || ''"
              :suffix="kpi.suffix || ''"
            />
          </div>
          <div class="relative z-10 mt-2 text-[11px] font-bold" :class="kpi.deltaPositive ? 'text-[#4A7C59]' : 'text-amber-700'">
            {{ kpi.delta }}
          </div>
        </div>
      </section>

      <!-- PRIMARY ANALYTICS: AREA TREND + DONUT -->
      <section class="grid gap-5 lg:grid-cols-12">
        <div v-spotlight="{ tilt: false }" class="wise-card animate-enter stagger-2 rounded-[30px] p-6 lg:col-span-7">
          <div class="relative z-10 mb-4 flex items-center justify-between">
            <h2 class="text-lg font-extrabold text-[#1E3526]">{{ dashboard.usageSeries.title }}</h2>
            <span class="rounded-full bg-[#C8D5B9]/75 px-3 py-1 font-mono text-[11px] font-bold text-[#1E3526]">6 Bulan</span>
          </div>
          <div class="relative z-10">
            <AreaTrendChart
              :labels="dashboard.usageSeries.labels"
              :primary="dashboard.usageSeries.primary"
              :primary-label="dashboard.usageSeries.primaryLabel"
              :secondary="dashboard.usageSeries.secondary"
              :secondary-label="dashboard.usageSeries.secondaryLabel"
              :unit="dashboard.usageSeries.unit"
              :accent-color="activeAccentHex"
            />
          </div>
        </div>

        <div v-spotlight="{ tilt: false }" class="wise-card animate-enter stagger-3 rounded-[30px] p-6 lg:col-span-5 flex flex-col justify-between gap-5">
          <div class="relative z-10">
            <h2 class="mb-4 text-lg font-extrabold text-[#1E3526]">{{ dashboard.breakdown.title }}</h2>
            <DonutChart :items="dashboard.breakdown.items" />
          </div>

          <div v-if="dashboard.insights?.[0]" class="relative z-10 flex items-start gap-2.5 rounded-2xl bg-[#C8D5B9]/40 p-3.5 border border-[#8FC0A9]/60 text-xs text-[#1E3526]">
            <AppIcon name="info" :size="18" class="mt-0.5" />
            <span class="font-medium leading-relaxed">{{ dashboard.insights[0] }}</span>
          </div>
        </div>
      </section>

      <!-- ROLE-TAILORED BOTTOM BENTO -->
      <!-- Penyetor & UMKM Kuliner: Live Liquid Bio-Vessel + Konversi Dampak Nyata -->
      <section
        v-if="isDonorRole"
        v-spotlight="{ tilt: false }"
        class="animate-enter stagger-3 bento-organic border border-[#8FC0A9]/75 bg-gradient-to-br from-[#C8D5B9]/65 via-[#FAF3DD]/85 to-[#8FC0A9]/45 p-6 shadow-[0_16px_36px_-14px_rgba(30,53,38,0.14)] backdrop-blur-md"
      >
        <div class="relative z-10 mb-4 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#1E3526]">
            <Leaf class="h-4 w-4 text-[#4A7C59]" />
            <span>Konversi Bio-Ekuivalensi Dampak Anda</span>
          </div>
          <router-link to="/leaderboard" class="text-xs font-bold text-[#1E3526] hover:text-[#4A7C59] hover:underline">
            Papan Peringkat →
          </router-link>
        </div>

        <div class="relative z-10 flex flex-col items-center gap-5 lg:flex-row">
          <LiquidBioVessel :liters="Number(donorLiters.toFixed(1))" :max-liters="Math.max(50, Math.ceil(donorLiters * 1.4))" label="Akumulasi Anda" />

          <div class="grid flex-1 w-full gap-3.5 sm:grid-cols-3">
            <div v-spotlight class="wise-card flex items-center gap-3.5 rounded-2xl p-4">
              <AppIcon name="water" :size="36" />
              <div class="relative z-10">
                <div class="text-xs font-medium text-[#3D5B47]">Air Minum (19L)</div>
                <div class="mt-0.5 font-mono text-xl font-extrabold text-[#1E3526]"><AnimatedNumber :value="impactEquiv.gallons" suffix=" galon" /></div>
              </div>
            </div>
            <div v-spotlight class="wise-card flex items-center gap-3.5 rounded-2xl p-4">
              <AppIcon name="environment" :size="36" />
              <div class="relative z-10">
                <div class="text-xs font-medium text-[#3D5B47]">Serapan Karbon</div>
                <div class="mt-0.5 font-mono text-xl font-extrabold text-[#4A7C59]"><AnimatedNumber :value="impactEquiv.trees" suffix=" pohon/thn" /></div>
              </div>
            </div>
            <div v-spotlight class="wise-card flex items-center gap-3.5 rounded-2xl p-4">
              <AppIcon name="economy" :size="36" />
              <div class="relative z-10">
                <div class="text-xs font-medium text-[#3D5B47]">Energi Biodiesel</div>
                <div class="mt-0.5 font-mono text-xl font-extrabold text-[#1E3526]"><AnimatedNumber :value="impactEquiv.biofuelKm" suffix=" km" /></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Petugas / Merchant / Operator: 3 Radial Performance Gauges -->
      <section v-else class="grid gap-4 md:grid-cols-3">
        <RadialGauge
          v-for="(g, i) in dashboard.gauges"
          :key="g.label"
          :label="g.label"
          :value="g.value"
          :max="g.max"
          :unit="g.unit"
          :description="g.description"
          :color="g.color"
          class="animate-enter"
          :class="`stagger-${i + 2}`"
        />
      </section>

      <!-- RECENT ACTIVITY -->
      <section v-spotlight="{ tilt: false }" class="wise-card animate-enter stagger-4 rounded-[30px] p-6">
        <div class="relative z-10 mb-4 flex items-center justify-between">
          <h2 class="text-lg font-extrabold text-[#1E3526]">Aktivitas Terbaru</h2>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-[#C8D5B9]/75 px-3 py-1 font-mono text-[11px] font-bold text-[#1E3526]">
            <span class="h-1.5 w-1.5 rounded-full bg-[#68B0AB] live-pulse-dot"></span>
            Live
          </span>
        </div>

        <div v-if="dashboard.recentActivity.length === 0" class="relative z-10 rounded-2xl border border-dashed border-[#C8D5B9] p-6 text-center text-xs text-[#3D5B47]">
          Belum ada aktivitas tercatat.
        </div>

        <div v-else class="relative z-10 grid gap-2.5 md:grid-cols-2">
          <div
            v-for="item in dashboard.recentActivity"
            :key="item.id"
            class="flex items-center justify-between gap-3 rounded-2xl border border-[#C8D5B9]/75 bg-[#FAF3DD]/75 px-4 py-3 transition hover:border-[#68B0AB] hover:bg-white/85"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="truncate text-sm font-bold text-[#1E3526]">{{ item.title }}</span>
                <span class="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase" :class="statusPillClass(item.status)">
                  {{ item.status }}
                </span>
              </div>
              <p class="mt-0.5 truncate text-xs text-[#3D5B47]">{{ item.detail }}</p>
            </div>
            <div class="shrink-0 text-right">
              <div v-if="item.amountLabel" class="font-mono text-xs font-extrabold text-[#4A7C59]">
                {{ item.amountLabel }}
              </div>
              <div class="font-mono text-[10px] text-[#3D5B47]/75">
                {{ new Date(item.timestamp).toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) }}
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>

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
