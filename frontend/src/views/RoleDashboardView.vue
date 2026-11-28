<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { apiFetch } from "../lib/api";
import { CORE_DEMO_ROLES } from "../lib/core-roles";
import { useAuthStore } from "../stores/auth";
import { useToastStore } from "../stores/toast";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import SparklineChart from "../components/SparklineChart.vue";
import AreaTrendChart from "../components/AreaTrendChart.vue";
import DonutChart from "../components/DonutChart.vue";
import RadialGauge from "../components/RadialGauge.vue";
import ImpactCertificateModal from "../components/ImpactCertificateModal.vue";
import {
  Droplets,
  Wallet,
  Sparkles,
  Leaf,
  Truck,
  CheckCircle2,
  Gauge,
  Gift,
  QrCode,
  TrendingUp,
  Package,
  Flame,
  ShieldCheck,
  Clock,
  Receipt,
  Landmark,
  FlaskConical,
  Award,
  ClipboardList,
  Users,
  Plus,
  Store,
  Factory,
  Sliders,
  Download,
  RefreshCw,
  Lightbulb,
  Layers,
} from "lucide-vue-next";

const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();

const dashboard = ref<any>(null);
const selectedRole = ref<string | undefined>(undefined);
const loading = ref(true);
const switchingDemo = ref<string | null>(null);
const error = ref("");
const showDemoSwitcher = ref(false);
const showCertModal = ref(false);

function formatKpiText(kpi: any) {
  if (!kpi) return "-";
  const val = Number(kpi.value || 0).toLocaleString("id-ID", {
    minimumFractionDigits: kpi.decimals || 0,
    maximumFractionDigits: kpi.decimals || 0,
  });
  return `${kpi.prefix || ""}${val}${kpi.suffix || ""}`;
}

const iconMap: Record<string, any> = {
  droplets: Droplets,
  wallet: Wallet,
  sparkles: Sparkles,
  leaf: Leaf,
  truck: Truck,
  "check-circle": CheckCircle2,
  gauge: Gauge,
  gift: Gift,
  "qr-code": QrCode,
  "trending-up": TrendingUp,
  package: Package,
  flame: Flame,
  "shield-check": ShieldCheck,
  clock: Clock,
  receipt: Receipt,
  landmark: Landmark,
  "flask-conical": FlaskConical,
  award: Award,
  "clipboard-list": ClipboardList,
  users: Users,
  plus: Plus,
  store: Store,
  factory: Factory,
  sliders: Sliders,
  download: Download,
};

const roleKey = computed(() => dashboard.value?.activeRole?.key || "household");
const isDonorRole = computed(() => ["household", "culinary_owner", "culinary_staff"].includes(roleKey.value));
const isCollectorRole = computed(() => roleKey.value === "collector");
const isMerchantRole = computed(() => roleKey.value === "merchant");
const isOperatorRole = computed(() => ["operator", "finance", "reviewer", "processor"].includes(roleKey.value));

const accentHexMap: Record<string, string> = {
  household: "#207505",
  culinary_owner: "#b45309",
  culinary_staff: "#0f766e",
  collector: "#0369a1",
  merchant: "#6d28d9",
  processor: "#be123c",
  operator: "#123802",
  finance: "#b45309",
  reviewer: "#0f766e",
};

const activeAccentHex = computed(() => accentHexMap[roleKey.value] || "#123802");

const impactEquiv = computed(() => {
  const kpi0 = dashboard.value?.kpis?.[0];
  const liters = kpi0?.suffix?.includes("L") ? Number(kpi0.value || 0) : 12.3;
  const safeL = Math.max(liters, 0);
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

async function switchToDemoRole(email: string, password: string, targetRoleKey: string) {
  switchingDemo.value = targetRoleKey;
  try {
    await auth.login(email, password);
    showDemoSwitcher.value = false;
    await loadDashboard(targetRoleKey);
    toast.show(`Dashboard ${dashboard.value?.activeRole?.label || targetRoleKey}`, {
      detail: "Tampilan disesuaikan dengan peran aktif.",
      variant: "info",
    });
  } catch (err: any) {
    error.value = err?.message || "Gagal berpindah peran";
  } finally {
    switchingDemo.value = null;
  }
}

function statusPillClass(status: string) {
  const s = String(status || "").toLowerCase();
  if (["credited", "paid", "used", "received", "active"].includes(s)) return "bg-[#def7cd] text-[#123802]";
  if (["assigned", "en_route", "awaiting_approval", "sent", "issued", "held", "processing"].includes(s)) return "bg-amber-100 text-amber-900";
  if (["requested", "draft", "open"].includes(s)) return "bg-slate-100 text-slate-700";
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
  <div class="mx-auto max-w-[1280px] space-y-6 px-6 py-8 md:px-10">
    <!-- ROLE-TAILORED HERO -->
    <section
      class="animate-enter rounded-[32px] p-6 sm:p-7 shadow-lg transition-all"
      :class="
        isCollectorRole
          ? 'bg-gradient-to-br from-[#0c4a6e] via-[#075985] to-[#082f49] text-white'
          : isMerchantRole
            ? 'bg-gradient-to-br from-[#3b0764] via-[#4c1d95] to-[#2e1065] text-white'
            : roleKey === 'culinary_owner'
              ? 'bg-gradient-to-br from-[#451a03] via-[#78350f] to-[#123802] text-white'
              : 'wise-card-forest'
      "
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-[#82eb34] px-3 py-1 text-[11px] font-extrabold text-[#123802]">
              <span class="h-1.5 w-1.5 rounded-full bg-[#123802] live-pulse-dot"></span>
              {{ dashboard?.activeRole?.label || auth.actor?.display_name }}
            </span>
            <span v-if="dashboard?.activeRole?.orgName" class="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white/90">
              {{ dashboard.activeRole.orgName }}
            </span>
          </div>

          <h1 class="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Halo, {{ auth.actor?.display_name }}
          </h1>
          <p class="mt-1 max-w-xl text-xs sm:text-sm text-white/80">
            {{ dashboard?.subtitle }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <router-link v-if="isDonorRole" to="/setor/baru" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <Plus class="h-4 w-4" /> Setor Baru
          </router-link>
          <button
            v-if="isDonorRole"
            @click="showCertModal = true"
            class="flex items-center gap-1.5 rounded-full border border-[#82eb34]/60 bg-[#82eb34]/15 px-4 py-2.5 text-xs font-extrabold text-[#82eb34] hover:bg-[#82eb34] hover:text-[#123802] transition cursor-pointer"
          >
            <Award class="h-4 w-4" /> Sertifikat PNG
          </button>

          <router-link v-if="isCollectorRole" to="/petugas" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <Truck class="h-4 w-4" /> Buka Tugas Jemput
          </router-link>
          <router-link v-if="isMerchantRole" to="/merchant" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <QrCode class="h-4 w-4" /> Validasi QR Kasir
          </router-link>
          <router-link v-if="isOperatorRole" to="/operasional" class="btn-lime flex items-center gap-1.5 px-5 py-2.5 text-xs">
            <Sliders class="h-4 w-4" /> Kelola Operasional
          </router-link>

          <button
            @click="showDemoSwitcher = !showDemoSwitcher"
            class="flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition cursor-pointer"
          >
            <Layers class="h-4 w-4 text-[#82eb34]" /> Ganti Role
          </button>

          <button
            @click="loadDashboard(selectedRole)"
            :disabled="loading"
            class="rounded-full border border-white/20 bg-white/10 p-2.5 text-white hover:bg-white/20 transition cursor-pointer"
            title="Segarkan"
          >
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          </button>
        </div>
      </div>
    </section>

    <!-- 5-ROLE DEMO SWITCHER -->
    <transition name="page">
      <div v-if="showDemoSwitcher" class="wise-card rounded-[28px] p-5 border-[#82eb34]">
        <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <button
            v-for="acc in CORE_DEMO_ROLES"
            :key="acc.roleKey"
            @click="switchToDemoRole(acc.email, acc.password, acc.roleKey)"
            :disabled="Boolean(switchingDemo)"
            class="flex items-center justify-between rounded-2xl border p-3 text-left transition cursor-pointer"
            :class="roleKey === acc.roleKey ? 'border-[#123802] bg-[#def7cd]' : 'border-slate-200 bg-[#f8fdf5] hover:border-[#82eb34]'"
          >
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-[#123802]">{{ acc.shortLabel }}</div>
              <div class="truncate text-[11px] text-slate-600">{{ acc.displayName }}</div>
            </div>
            <span class="ml-2 shrink-0 rounded-full bg-[#123802] px-2.5 py-0.5 text-[10px] font-bold text-[#82eb34]">
              {{ switchingDemo === acc.roleKey ? "..." : roleKey === acc.roleKey ? "Aktif" : "Buka" }}
            </span>
          </button>
        </div>
      </div>
    </transition>

    <div v-if="error" class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{{ error }}</div>

    <div v-if="loading && !dashboard" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="i in 4" :key="i" class="wise-card h-32 animate-pulse rounded-[24px] p-5"></div>
    </div>

    <template v-else-if="dashboard">
      <!-- 4 CLEAN KPI CARDS -->
      <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="(kpi, idx) in dashboard.kpis"
          :key="kpi.id"
          class="wise-card wise-card-hover animate-enter rounded-[24px] p-5"
          :class="`stagger-${idx + 1}`"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#def7cd] text-[#123802]">
              <component :is="iconMap[kpi.icon] || Droplets" class="h-5 w-5" />
            </div>
            <SparklineChart :data="kpi.sparkline" :color="activeAccentHex" :height="32" />
          </div>

          <div class="mt-3.5 text-xs font-semibold text-slate-500">{{ kpi.label }}</div>
          <div class="mt-0.5 text-2xl font-extrabold tracking-tight text-[#0e0f0c]">
            <AnimatedNumber
              :value="kpi.value"
              :decimals="kpi.decimals || 0"
              :prefix="kpi.prefix || ''"
              :suffix="kpi.suffix || ''"
            />
          </div>
          <div class="mt-2 text-[11px] font-bold" :class="kpi.deltaPositive ? 'text-[#207505]' : 'text-amber-700'">
            {{ kpi.delta }}
          </div>
        </div>
      </section>

      <!-- PRIMARY ANALYTICS: AREA TREND + DONUT -->
      <section class="grid gap-5 lg:grid-cols-12">
        <div class="wise-card animate-enter stagger-2 rounded-[28px] p-6 lg:col-span-7">
          <div class="mb-4 flex items-center justify-between">
            <h2 class="text-base font-extrabold text-[#0e0f0c]">{{ dashboard.usageSeries.title }}</h2>
            <span class="rounded-full bg-[#def7cd] px-3 py-1 text-[11px] font-bold text-[#123802]">6 Bulan</span>
          </div>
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

        <div class="wise-card animate-enter stagger-3 rounded-[28px] p-6 lg:col-span-5 flex flex-col justify-between gap-5">
          <div>
            <h2 class="mb-4 text-base font-extrabold text-[#0e0f0c]">{{ dashboard.breakdown.title }}</h2>
            <DonutChart :items="dashboard.breakdown.items" />
          </div>

          <div v-if="dashboard.insights?.[0]" class="flex items-start gap-2.5 rounded-2xl bg-[#f4fcf0] p-3.5 border border-[#def7cd] text-xs text-[#123802]">
            <Lightbulb class="h-4 w-4 shrink-0 text-[#207505] mt-0.5" />
            <span class="font-medium leading-relaxed">{{ dashboard.insights[0] }}</span>
          </div>
        </div>
      </section>

      <!-- ROLE-TAILORED BOTTOM WIDGET (Zero Redundancy!) -->
      <!-- Penyetor & UMKM Kuliner: Konversi Dampak Nyata -->
      <section
        v-if="isDonorRole"
        class="animate-enter stagger-3 rounded-[28px] border border-[#82eb34]/45 bg-[#def7cd] p-5 sm:p-6"
      >
        <div class="mb-3 flex items-center justify-between">
          <div class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#123802]">
            <Leaf class="h-4 w-4 text-[#207505]" />
            Dampak Nyata Anda Setara Dengan
          </div>
          <router-link to="/leaderboard" class="text-xs font-extrabold text-[#123802] hover:underline">
            Papan Peringkat →
          </router-link>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="rounded-2xl bg-white p-4">
            <div class="text-xs text-slate-500">💧 Air Minum (19L)</div>
            <div class="mt-1 text-xl font-extrabold text-[#123802]"><AnimatedNumber :value="impactEquiv.gallons" suffix=" galon" /></div>
          </div>
          <div class="rounded-2xl bg-white p-4">
            <div class="text-xs text-slate-500">🌳 Serapan Karbon</div>
            <div class="mt-1 text-xl font-extrabold text-[#207505]"><AnimatedNumber :value="impactEquiv.trees" suffix=" pohon/thn" /></div>
          </div>
          <div class="rounded-2xl bg-white p-4">
            <div class="text-xs text-slate-500">🛵 Energi Biodiesel</div>
            <div class="mt-1 text-xl font-extrabold text-[#123802]"><AnimatedNumber :value="impactEquiv.biofuelKm" suffix=" km" /></div>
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

      <!-- RECENT ACTIVITY (Full-width clean list) -->
      <section class="wise-card animate-enter stagger-4 rounded-[28px] p-6">
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-base font-extrabold text-[#0e0f0c]">Aktivitas Terbaru</h2>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-[#def7cd] px-3 py-1 text-[11px] font-bold text-[#123802]">
            <span class="h-1.5 w-1.5 rounded-full bg-[#207505] live-pulse-dot"></span>
            Live
          </span>
        </div>

        <div v-if="dashboard.recentActivity.length === 0" class="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
          Belum ada aktivitas tercatat.
        </div>

        <div v-else class="grid gap-2.5 md:grid-cols-2">
          <div
            v-for="item in dashboard.recentActivity"
            :key="item.id"
            class="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-[#f8fdf5] px-4 py-3 transition hover:bg-[#def7cd]/45"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="truncate text-sm font-bold text-[#0e0f0c]">{{ item.title }}</span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase" :class="statusPillClass(item.status)">
                  {{ item.status }}
                </span>
              </div>
              <p class="mt-0.5 truncate text-xs text-slate-500">{{ item.detail }}</p>
            </div>
            <div class="shrink-0 text-right">
              <div v-if="item.amountLabel" class="font-mono text-xs font-extrabold text-[#123802]">
                {{ item.amountLabel }}
              </div>
              <div class="text-[10px] text-slate-400">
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
