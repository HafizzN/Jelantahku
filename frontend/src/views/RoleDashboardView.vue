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
  ArrowUpRight,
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
    error.value = err?.message || "Gagal memuat dashboard penggunaan";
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
      detail: "Tampilan & analitik disesuaikan otomatis dengan peran aktif.",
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
  <div class="mx-auto max-w-[1280px] px-6 py-8 md:px-10">
    <!-- ROLE-TAILORED HERO HEADER -->
    <section
      class="animate-enter rounded-[36px] p-6 sm:p-8 shadow-lg transition-all"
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
      <div class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-2 rounded-full bg-[#82eb34] px-3.5 py-1 text-xs font-extrabold text-[#123802]">
              <span class="h-2 w-2 rounded-full bg-[#123802] live-pulse-dot"></span>
              {{ dashboard?.activeRole?.badge || "Dashboard" }}
            </span>
            <span v-if="dashboard?.activeRole?.orgName" class="rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white/90">
              {{ dashboard.activeRole.orgName }}
            </span>
          </div>

          <h1 class="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            <template v-if="isDonorRole">Ringkasan Sirkular · </template>
            <template v-else-if="isCollectorRole">Panel Lapangan · </template>
            <template v-else-if="isMerchantRole">Analitik Kasir & Promo · </template>
            <template v-else>Pusat Komando · </template>
            <span class="text-[#82eb34]">{{ dashboard?.activeRole?.label || auth.actor?.display_name }}</span>
          </h1>
          <p class="mt-1.5 max-w-2xl text-sm text-white/80">
            {{ dashboard?.subtitle || "Memuat analitik penggunaan sesuai peran Anda..." }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            v-if="isDonorRole"
            @click="showCertModal = true"
            class="flex items-center gap-2 rounded-full border border-[#82eb34]/60 bg-[#82eb34]/15 px-4 py-2.5 text-xs font-extrabold text-[#82eb34] hover:bg-[#82eb34] hover:text-[#123802] transition cursor-pointer"
          >
            <Award class="h-4 w-4" />
            Kartu Dampak (PNG)
          </button>

          <router-link
            v-if="isCollectorRole"
            to="/petugas"
            class="btn-lime flex items-center gap-2 px-5 py-2.5 text-xs"
          >
            <Truck class="h-4 w-4" />
            Buka Tugas Jemput
          </router-link>

          <router-link
            v-if="isMerchantRole"
            to="/merchant"
            class="btn-lime flex items-center gap-2 px-5 py-2.5 text-xs"
          >
            <QrCode class="h-4 w-4" />
            Validasi QR Kasir
          </router-link>

          <router-link
            v-if="isOperatorRole"
            to="/operasional"
            class="btn-lime flex items-center gap-2 px-5 py-2.5 text-xs"
          >
            <Sliders class="h-4 w-4" />
            Kelola Operasional
          </router-link>

          <button
            @click="showDemoSwitcher = !showDemoSwitcher"
            class="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition cursor-pointer"
          >
            <Layers class="h-4 w-4 text-[#82eb34]" />
            Ganti Role (5 Peran)
          </button>

          <button
            @click="loadDashboard(selectedRole)"
            :disabled="loading"
            class="rounded-full border border-white/20 bg-white/10 p-2.5 text-white hover:bg-white/20 transition cursor-pointer"
            title="Segarkan data"
          >
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          </button>
        </div>
      </div>
    </section>

    <!-- CLEAN 5-ROLE DEMO SWITCHER -->
    <transition name="page">
      <div v-if="showDemoSwitcher" class="wise-card mt-5 rounded-[32px] p-6 border-[#82eb34]">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h3 class="text-sm font-extrabold text-[#123802]">Pilih 1 dari 5 Peran Utama</h3>
            <p class="text-xs text-slate-500">Setiap peran menampilkan tata letak & analitik yang disesuaikan.</p>
          </div>
          <button @click="showDemoSwitcher = false" class="text-xs font-bold text-slate-500 hover:text-[#123802] cursor-pointer">
            Tutup
          </button>
        </div>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <button
            v-for="acc in CORE_DEMO_ROLES"
            :key="acc.roleKey"
            @click="switchToDemoRole(acc.email, acc.password, acc.roleKey)"
            :disabled="Boolean(switchingDemo)"
            class="flex flex-col justify-between rounded-2xl border p-3.5 text-left transition cursor-pointer"
            :class="
              roleKey === acc.roleKey
                ? 'border-[#123802] bg-[#def7cd]'
                : 'border-slate-200 bg-[#f8fdf5] hover:border-[#82eb34] hover:bg-[#def7cd]/50'
            "
          >
            <div>
              <div class="text-xs font-extrabold text-[#123802]">{{ acc.shortLabel }}</div>
              <div class="mt-0.5 truncate text-[11px] text-slate-600">{{ acc.displayName }}</div>
            </div>
            <span class="mt-3 inline-block w-fit rounded-full bg-[#123802] px-2.5 py-0.5 text-[10px] font-bold text-[#82eb34]">
              {{ switchingDemo === acc.roleKey ? "Memuat..." : roleKey === acc.roleKey ? "Aktif" : "Buka" }}
            </span>
          </button>
        </div>
      </div>
    </transition>

    <div v-if="error" class="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
      {{ error }}
    </div>

    <div v-if="loading && !dashboard" class="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="i in 4" :key="i" class="wise-card h-36 animate-pulse rounded-[28px] p-5"></div>
    </div>

    <template v-else-if="dashboard">
      <!-- 4 KPI Cards -->
      <section class="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="(kpi, idx) in dashboard.kpis"
          :key="kpi.id"
          class="wise-card wise-card-hover animate-enter rounded-[28px] p-5"
          :class="`stagger-${idx + 1}`"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#def7cd] text-[#123802]">
              <component :is="iconMap[kpi.icon] || Droplets" class="h-5 w-5" />
            </div>
            <SparklineChart :data="kpi.sparkline" :color="activeAccentHex" :height="34" />
          </div>

          <div class="mt-4">
            <div class="text-xs font-semibold text-slate-500">{{ kpi.label }}</div>
            <div class="mt-1 text-2xl font-extrabold tracking-tight text-[#0e0f0c]">
              <AnimatedNumber
                :value="kpi.value"
                :decimals="kpi.decimals || 0"
                :prefix="kpi.prefix || ''"
                :suffix="kpi.suffix || ''"
              />
            </div>
          </div>

          <div class="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
            <span class="font-bold" :class="kpi.deltaPositive ? 'text-[#207505]' : 'text-amber-700'">
              {{ kpi.delta }}
            </span>
            <span class="truncate max-w-[130px] text-slate-400" :title="kpi.hint">{{ kpi.hint }}</span>
          </div>
        </div>
      </section>

      <!-- ROLE-SPECIFIC HIGHLIGHT SECTION -->
      <!-- 1. Khusus Penyetor & UMKM Kuliner: Konversi Dampak Nyata ("Setara Dengan...") -->
      <section
        v-if="isDonorRole"
        class="mt-6 animate-enter stagger-2 rounded-[32px] border border-[#82eb34]/45 bg-gradient-to-r from-[#def7cd] via-[#eefbe5] to-[#def7cd] p-5 sm:p-6"
      >
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#123802]">
            <Leaf class="h-4 w-4 text-[#207505]" />
            Dampak Nyata Kontribusi Anda ("Setara Dengan...")
          </div>
          <router-link to="/leaderboard" class="text-xs font-extrabold text-[#123802] underline decoration-[#82eb34] decoration-2 underline-offset-4 hover:text-[#207505]">
            Lihat Papan Peringkat →
          </router-link>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="rounded-2xl bg-white p-4 shadow-xs">
            <div class="text-xs font-semibold text-slate-500">💧 Air Minum Terselamatkan</div>
            <div class="mt-1 text-xl font-extrabold text-[#123802]">
              <AnimatedNumber :value="impactEquiv.gallons" suffix=" galon" />
            </div>
            <div class="text-[11px] text-slate-400">Setara galon air minum ukuran 19 liter</div>
          </div>
          <div class="rounded-2xl bg-white p-4 shadow-xs">
            <div class="text-xs font-semibold text-slate-500">🌳 Serapan Karbon Pohon</div>
            <div class="mt-1 text-xl font-extrabold text-[#207505]">
              <AnimatedNumber :value="impactEquiv.trees" suffix=" pohon/thn" />
            </div>
            <div class="text-[11px] text-slate-400">Estimasi serapan CO₂e pohon dewasa</div>
          </div>
          <div class="rounded-2xl bg-white p-4 shadow-xs">
            <div class="text-xs font-semibold text-slate-500">🛵 Energi Biodiesel Bersih</div>
            <div class="mt-1 text-xl font-extrabold text-[#123802]">
              <AnimatedNumber :value="impactEquiv.biofuelKm" suffix=" km" />
            </div>
            <div class="text-[11px] text-slate-400">Jarak tempuh kendaraan ramah lingkungan</div>
          </div>
        </div>
      </section>

      <!-- 2. Khusus Petugas / Merchant / Operator: Radial Performance Gauges di atas -->
      <section v-if="!isDonorRole" class="mt-6 grid gap-4 md:grid-cols-3">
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

      <!-- Main Charts Row -->
      <section class="mt-6 grid gap-5 lg:grid-cols-12">
        <div class="wise-card animate-enter stagger-2 rounded-[32px] p-6 lg:col-span-7">
          <div class="mb-4 flex items-start justify-between">
            <div>
              <h2 class="text-base font-extrabold text-[#0e0f0c]">{{ dashboard.usageSeries.title }}</h2>
              <p class="text-xs text-slate-500">{{ dashboard.usageSeries.subtitle }}</p>
            </div>
            <span class="rounded-full bg-[#def7cd] px-3 py-1 text-[11px] font-bold text-[#123802]">
              6 Bulan
            </span>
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

        <div class="wise-card animate-enter stagger-3 rounded-[32px] p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <h2 class="text-base font-extrabold text-[#0e0f0c]">{{ dashboard.breakdown.title }}</h2>
            <p class="mb-5 text-xs text-slate-500">{{ dashboard.breakdown.subtitle }}</p>
            <DonutChart :items="dashboard.breakdown.items" />
          </div>

          <div class="mt-6 rounded-2xl bg-[#f4fcf0] p-4 space-y-1.5 border border-[#def7cd]">
            <div class="flex items-center gap-1.5 text-xs font-extrabold text-[#123802]">
              <Lightbulb class="h-3.5 w-3.5 text-[#207505]" />
              Rekomendasi Peran
            </div>
            <p v-for="(tip, i) in dashboard.insights" :key="i" class="text-xs leading-relaxed text-[#454745]">
              • {{ tip }}
            </p>
          </div>
        </div>
      </section>

      <!-- Radial Gauges for Donor Roles (di bawah grafik) -->
      <section v-if="isDonorRole" class="mt-6 grid gap-4 md:grid-cols-3">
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

      <!-- Quick Actions & Live Activity -->
      <section class="mt-6 grid gap-5 lg:grid-cols-12">
        <div class="wise-card animate-enter stagger-3 rounded-[32px] p-6 lg:col-span-5">
          <h2 class="text-base font-extrabold text-[#0e0f0c]">Aksi Cepat</h2>
          <p class="mb-4 text-xs text-slate-500">Pintasan utama untuk peran {{ dashboard.activeRole.label }}</p>

          <div class="space-y-3">
            <router-link
              v-for="act in dashboard.quickActions"
              :key="act.label"
              :to="act.to"
              class="group flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#f8fdf5] p-4 transition-all hover:border-[#82eb34] hover:bg-[#def7cd]/55 hover:-translate-y-0.5"
            >
              <div class="flex items-center gap-3.5">
                <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[#123802] text-[#82eb34]">
                  <component :is="iconMap[act.icon] || ArrowUpRight" class="h-5 w-5" />
                </div>
                <div>
                  <div class="text-sm font-extrabold text-[#0e0f0c]">{{ act.label }}</div>
                  <div class="text-xs text-slate-500">{{ act.description }}</div>
                </div>
              </div>
              <ArrowUpRight class="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#123802]" />
            </router-link>
          </div>
        </div>

        <div class="wise-card animate-enter stagger-4 rounded-[32px] p-6 lg:col-span-7">
          <div class="mb-4 flex items-center justify-between">
            <div>
              <h2 class="text-base font-extrabold text-[#0e0f0c]">Aktivitas Terbaru</h2>
              <p class="text-xs text-slate-500">Log transaksi & kejadian terkini dari PostgreSQL</p>
            </div>
            <span class="inline-flex items-center gap-1.5 rounded-full bg-[#def7cd] px-3 py-1 text-[11px] font-bold text-[#123802]">
              <span class="h-2 w-2 rounded-full bg-[#207505] live-pulse-dot"></span>
              Live
            </span>
          </div>

          <div v-if="dashboard.recentActivity.length === 0" class="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            Belum ada aktivitas tercatat pada peran ini.
          </div>

          <div v-else class="space-y-2.5">
            <div
              v-for="item in dashboard.recentActivity"
              :key="item.id"
              class="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-[#f8fdf5] px-4 py-3 transition hover:bg-[#def7cd]/40"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="truncate text-sm font-bold text-[#0e0f0c]">{{ item.title }}</span>
                  <span class="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase" :class="statusPillClass(item.status)">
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
        </div>
      </section>
    </template>

    <!-- Shareable Eco-Impact Certificate Modal -->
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
