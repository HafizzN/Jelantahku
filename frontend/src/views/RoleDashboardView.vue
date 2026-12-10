<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import BarHighlightChart from "../components/BarHighlightChart.vue";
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
  ArrowUpRight,
  Wallet,
  Store,
  Trophy,
  Factory,
  Lightbulb,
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

const firstName = computed(() => String(auth.actor?.display_name || "Sahabat").split(" ")[0]);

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

const seriesValues = computed<number[]>(() => (dashboard.value?.usageSeries?.primary || []).map((v: any) => Number(v) || 0));
const seriesAverage = computed(() => {
  const arr = seriesValues.value;
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
});

const quickActions = computed(() => {
  if (isCollectorRole.value) {
    return [
      { label: "Buka tugas jemput hari ini", to: "/petugas", icon: Truck },
      { label: "Lihat saldo & poin Anda", to: "/dompet", icon: Wallet },
      { label: "Cek papan peringkat", to: "/leaderboard", icon: Trophy },
    ];
  }
  if (isMerchantRole.value) {
    return [
      { label: "Validasi voucher QR di kasir", to: "/merchant", icon: QrCode },
      { label: "Lihat katalog promo UMKM", to: "/katalog", icon: Store },
      { label: "Cek papan peringkat", to: "/leaderboard", icon: Trophy },
    ];
  }
  if (isOperatorRole.value) {
    return [
      { label: "Kelola operasional & persetujuan", to: "/operasional", icon: Sliders },
      { label: "Pantau fasilitas biofuel", to: "/fasilitas", icon: Factory },
      { label: "Cek papan peringkat", to: "/leaderboard", icon: Trophy },
    ];
  }
  return [
    { label: "Jadwalkan setor jelantah baru", to: "/setor/baru", icon: Plus },
    { label: "Tukar poin di dompet Anda", to: "/dompet", icon: Wallet },
    { label: "Jelajahi voucher UMKM", to: "/katalog", icon: Store },
  ];
});

const heroAction = computed(() => {
  if (isCollectorRole.value) return { label: "Tugas Jemput", to: "/petugas", icon: Truck };
  if (isMerchantRole.value) return { label: "Validasi QR", to: "/merchant", icon: QrCode };
  if (isOperatorRole.value) return { label: "Kelola Operasional", to: "/operasional", icon: Sliders };
  return { label: "Setor Baru", to: "/setor/baru", icon: Plus };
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
  if (["credited", "paid", "used", "received", "active"].includes(s)) return "bg-[#BBF7D0] text-[#14532D]";
  if (["assigned", "en_route", "awaiting_approval", "sent", "issued", "held", "processing"].includes(s)) return "bg-[#FDE68A] text-[#78350F]";
  if (["requested", "draft", "open"].includes(s)) return "bg-white text-[#3D5B47]";
  return "bg-rose-100 text-rose-800";
}

const tiltClasses = ["-rotate-[1.6deg]", "rotate-[1.2deg]", "-rotate-[0.6deg]"];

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
  <div class="mx-auto max-w-[1320px] px-3 py-5 sm:px-5 md:py-8">
    <div class="dash-shell relative overflow-hidden rounded-[40px] p-5 sm:p-8 lg:p-10">
      <!-- Soft ambient light blobs -->
      <div class="pointer-events-none absolute -top-24 right-[-6%] h-80 w-80 rounded-full bg-[#FDE68A]/50 blur-3xl"></div>
      <div class="pointer-events-none absolute bottom-[-8%] left-[-5%] h-96 w-96 rounded-full bg-[#8FC0A9]/45 blur-3xl"></div>

      <!-- HEADER -->
      <header class="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div class="animate-enter">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1 text-[11px] font-bold text-[#1E3526] shadow-sm">
              <span class="h-1.5 w-1.5 rounded-full bg-[#F59E0B] live-pulse-dot"></span>
              {{ dashboard?.activeRole?.label || "Memuat…" }}
            </span>
            <span v-if="dashboard?.activeRole?.orgName" class="rounded-full bg-white/55 px-3 py-1 text-[11px] font-semibold text-[#3D5B47]">
              {{ dashboard.activeRole.orgName }}
            </span>
          </div>
          <h1 class="mt-3 text-5xl font-medium leading-none tracking-[-0.045em] text-[#14221A] sm:text-6xl">
            Hai, {{ firstName }}!
          </h1>
          <p class="mt-2 max-w-xl text-sm text-[#3D5B47]">{{ dashboard?.subtitle }}</p>
        </div>

        <div class="animate-enter stagger-2 flex flex-wrap items-center gap-2.5">
          <router-link
            v-magnetic
            :to="heroAction.to"
            class="inline-flex items-center gap-2 rounded-full bg-[#14221A] px-6 py-3 text-xs font-bold text-white shadow-[0_14px_28px_-10px_rgba(20,34,26,0.6)] transition hover:bg-[#1E3526]"
          >
            <component :is="heroAction.icon" class="h-4 w-4 text-[#FBBF24]" />
            {{ heroAction.label }}
          </router-link>
          <button
            v-if="isDonorRole"
            v-magnetic="0.14"
            @click="showCertModal = true"
            class="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white/85 px-5 py-3 text-xs font-bold text-[#14221A] shadow-sm transition hover:bg-white"
          >
            <Award class="h-4 w-4 text-[#D97706]" /> Sertifikat
          </button>
          <button
            @click="loadDashboard(selectedRole)"
            :disabled="loading"
            class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/85 text-[#14221A] shadow-sm transition hover:bg-white"
            title="Segarkan"
          >
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          </button>
        </div>
      </header>

      <div v-if="error" class="relative z-10 mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{{ error }}</div>

      <div v-if="loading && !dashboard" class="relative z-10 mt-8 grid gap-5 lg:grid-cols-12">
        <div class="glass-panel h-72 animate-pulse lg:col-span-3"></div>
        <div class="glass-panel h-72 animate-pulse lg:col-span-5"></div>
        <div class="glass-panel h-72 animate-pulse lg:col-span-4"></div>
      </div>

      <div v-else-if="dashboard" class="relative z-10 mt-8 grid gap-5 lg:grid-cols-12">
        <!-- COLUMN A: HERO NUMBER + YELLOW STAT CARD -->
        <div class="flex flex-col gap-5 lg:col-span-3">
          <div class="animate-enter stagger-1 px-1">
            <div class="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4A7C59]">{{ dashboard.kpis[0]?.label }}</div>
            <div class="mt-1 text-6xl font-medium leading-[0.95] tracking-[-0.05em] text-[#14221A] xl:text-7xl">
              <AnimatedNumber
                :value="dashboard.kpis[0]?.value || 0"
                :decimals="dashboard.kpis[0]?.decimals || 0"
                :prefix="dashboard.kpis[0]?.prefix || ''"
                :suffix="dashboard.kpis[0]?.suffix || ''"
              />
            </div>
            <div class="mt-2 text-xs font-bold" :class="dashboard.kpis[0]?.deltaPositive ? 'text-[#4A7C59]' : 'text-amber-700'">
              {{ dashboard.kpis[0]?.delta }}
            </div>
          </div>

          <div
            v-spotlight
            class="animate-enter stagger-2 relative rounded-[28px] bg-gradient-to-br from-[#FDE68A] via-[#FCD34D] to-[#FBBF24] p-5 shadow-[0_22px_40px_-18px_rgba(217,119,6,0.55)]"
          >
            <div class="relative z-10 flex items-center justify-between">
              <span class="text-sm font-extrabold text-[#14221A]">Ringkasan</span>
              <span class="rounded-full bg-[#6366F1]/90 px-2.5 py-0.5 text-[10px] font-bold text-white">Statistik</span>
            </div>
            <div class="relative z-10 mt-4 grid grid-cols-3 gap-2">
              <div v-for="kpi in dashboard.kpis.slice(1, 4)" :key="kpi.id">
                <div class="text-[1.15rem] font-extrabold leading-tight tracking-tight text-[#14221A] sm:text-xl">
                  <AnimatedNumber :value="kpi.value" :decimals="kpi.decimals || 0" :prefix="kpi.prefix || ''" :suffix="kpi.suffix || ''" />
                </div>
                <div class="mt-0.5 text-[10px] font-semibold leading-snug text-[#78350F]">{{ kpi.label }}</div>
              </div>
            </div>
          </div>

          <div v-if="dashboard.insights?.[0]" class="animate-enter stagger-3 flex items-start gap-3 rounded-[24px] bg-white/55 p-4 text-xs text-[#1E3526] backdrop-blur">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FDE68A]">
              <Lightbulb class="h-4 w-4 text-[#B45309]" />
            </span>
            <span class="font-medium leading-relaxed">{{ dashboard.insights[0] }}</span>
          </div>
        </div>

        <!-- COLUMN B: BAR CHART + BREAKDOWN -->
        <div class="flex flex-col gap-5 lg:col-span-5">
          <div v-spotlight="{ tilt: false }" class="glass-panel animate-enter stagger-2 p-6">
            <div class="relative z-10 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="text-2xl font-medium tracking-[-0.03em] text-[#14221A]">{{ dashboard.usageSeries.title }}</h2>
                <p class="mt-1 text-xs text-[#3D5B47]">
                  {{ dashboard.usageSeries.primaryLabel }} · 6 bulan terakhir
                </p>
              </div>
              <span class="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#14221A] shadow-sm">
                <span class="h-2 w-2 rounded-full bg-[#6366F1]"></span> Sistem normal
              </span>
            </div>

            <div class="relative z-10 mt-5 flex items-end justify-between gap-4">
              <div>
                <div class="text-5xl font-medium leading-none tracking-[-0.05em] text-[#14221A]">
                  <AnimatedNumber :value="Number(seriesAverage.toFixed(1))" :decimals="1" />
                  <span class="ml-1 text-base font-semibold text-[#3D5B47]">{{ dashboard.usageSeries.unit }}</span>
                </div>
                <div class="mt-1 text-xs text-[#3D5B47]">Rata-rata per bulan</div>
              </div>
              <router-link
                to="/dompet"
                class="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-[11px] font-bold text-[#14221A] shadow-sm transition hover:bg-white"
              >
                Lihat dompet <ArrowUpRight class="h-3.5 w-3.5" />
              </router-link>
            </div>

            <div class="relative z-10 mt-6">
              <BarHighlightChart :labels="dashboard.usageSeries.labels" :values="seriesValues" :unit="dashboard.usageSeries.unit" />
            </div>
          </div>

          <div v-spotlight="{ tilt: false }" class="glass-panel animate-enter stagger-3 p-6">
            <div class="relative z-10 mb-4 flex items-center justify-between">
              <h2 class="text-xl font-medium tracking-[-0.03em] text-[#14221A]">{{ dashboard.breakdown.title }}</h2>
              <span class="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-[#14221A]">{{ dashboard.breakdown.items.length }} kategori</span>
            </div>
            <div class="relative z-10">
              <DonutChart :items="dashboard.breakdown.items" />
            </div>
          </div>
        </div>

        <!-- COLUMN C: QUICK REQUESTS + FLOATING TILTED ACTIVITY CARDS -->
        <div class="flex flex-col gap-5 lg:col-span-4">
          <div v-spotlight="{ tilt: false }" class="glass-panel animate-enter stagger-2 p-6">
            <div class="relative z-10 flex items-center justify-between">
              <h2 class="flex items-center gap-2 text-xl font-medium tracking-[-0.03em] text-[#14221A]">
                <span class="flex h-8 w-8 items-center justify-center rounded-full bg-[#FBBF24]/90"><Leaf class="h-4 w-4 text-[#14221A]" /></span>
                Aksi cepat
              </h2>
            </div>
            <ul class="relative z-10 mt-3 divide-y divide-[#14221A]/8">
              <li v-for="a in quickActions" :key="a.to">
                <router-link :to="a.to" class="group flex items-center justify-between gap-3 py-3 text-[13px] font-semibold text-[#14221A]">
                  <span class="flex items-center gap-2.5">
                    <component :is="a.icon" class="h-4 w-4 text-[#4A7C59]" />
                    {{ a.label }}
                  </span>
                  <span class="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 transition group-hover:bg-[#14221A] group-hover:text-[#FBBF24]">
                    <ArrowUpRight class="h-3.5 w-3.5" />
                  </span>
                </router-link>
              </li>
            </ul>
          </div>

          <div class="animate-enter stagger-3">
            <div class="mb-3 flex items-center justify-between px-1">
              <h2 class="text-xl font-medium tracking-[-0.03em] text-[#14221A]">Aktivitas terbaru</h2>
              <span class="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-bold text-[#14221A]">
                <span class="h-1.5 w-1.5 rounded-full bg-[#22C55E] live-pulse-dot"></span> Live
              </span>
            </div>

            <div
              v-if="dashboard.recentActivity.length === 0"
              class="rounded-[24px] border border-dashed border-[#14221A]/20 bg-white/40 p-6 text-center text-xs text-[#3D5B47]"
            >
              Belum ada aktivitas tercatat.
            </div>

            <div v-else class="space-y-3">
              <div
                v-for="(item, i) in dashboard.recentActivity.slice(0, 3)"
                :key="item.id"
                class="float-card rounded-[24px] bg-white/90 p-4 shadow-[0_18px_34px_-18px_rgba(20,34,26,0.35)]"
                :class="tiltClasses[i % 3]"
              >
                <div class="flex items-start justify-between gap-2">
                  <span class="truncate text-sm font-bold text-[#14221A]">{{ item.title }}</span>
                  <span class="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase" :class="statusPillClass(item.status)">
                    {{ item.status }}
                  </span>
                </div>
                <div class="mt-2 flex items-end justify-between gap-3 border-t border-[#14221A]/8 pt-2">
                  <p class="truncate text-xs text-[#3D5B47]">{{ item.detail }}</p>
                  <div class="shrink-0 text-right">
                    <div v-if="item.amountLabel" class="font-mono text-xs font-extrabold text-[#4A7C59]">{{ item.amountLabel }}</div>
                    <div class="font-mono text-[10px] text-[#3D5B47]/70">
                      {{ new Date(item.timestamp).toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) }}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- BOTTOM ROW: ROLE-TAILORED -->
        <section v-if="isDonorRole" class="glass-panel animate-enter stagger-4 p-6 lg:col-span-12">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-xl font-medium tracking-[-0.03em] text-[#14221A]">Konversi dampak Anda</h2>
            <router-link to="/leaderboard" class="inline-flex items-center gap-1 rounded-full bg-white/90 px-3.5 py-1.5 text-[11px] font-bold text-[#14221A] shadow-sm">
              Papan peringkat <ArrowUpRight class="h-3.5 w-3.5" />
            </router-link>
          </div>
          <div class="flex flex-col items-center gap-6 lg:flex-row">
            <LiquidBioVessel
              :liters="Number(donorLiters.toFixed(1))"
              :max-liters="Math.max(50, Math.ceil(donorLiters * 1.4))"
              label="Akumulasi Anda"
            />
            <div class="grid w-full flex-1 gap-3.5 sm:grid-cols-3">
              <div class="flex items-center gap-3.5 rounded-[22px] bg-white/80 p-4">
                <AppIcon name="water" :size="36" />
                <div>
                  <div class="text-xs font-medium text-[#3D5B47]">Air minum (19L)</div>
                  <div class="mt-0.5 text-xl font-extrabold tracking-tight text-[#14221A]"><AnimatedNumber :value="impactEquiv.gallons" suffix=" galon" /></div>
                </div>
              </div>
              <div class="flex items-center gap-3.5 rounded-[22px] bg-white/80 p-4">
                <AppIcon name="environment" :size="36" />
                <div>
                  <div class="text-xs font-medium text-[#3D5B47]">Serapan karbon</div>
                  <div class="mt-0.5 text-xl font-extrabold tracking-tight text-[#4A7C59]"><AnimatedNumber :value="impactEquiv.trees" suffix=" pohon/thn" /></div>
                </div>
              </div>
              <div class="flex items-center gap-3.5 rounded-[22px] bg-white/80 p-4">
                <AppIcon name="economy" :size="36" />
                <div>
                  <div class="text-xs font-medium text-[#3D5B47]">Energi biodiesel</div>
                  <div class="mt-0.5 text-xl font-extrabold tracking-tight text-[#14221A]"><AnimatedNumber :value="impactEquiv.biofuelKm" suffix=" km" /></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section v-else class="grid gap-4 md:grid-cols-3 lg:col-span-12">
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
.dash-shell {
  background:
    radial-gradient(120% 90% at 85% 0%, rgba(253, 230, 138, 0.35), transparent 55%),
    radial-gradient(100% 80% at 0% 100%, rgba(143, 192, 169, 0.4), transparent 60%),
    linear-gradient(160deg, #f6f3ea 0%, #ecefe4 55%, #e3ebdc 100%);
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  box-shadow:
    0 40px 80px -30px rgba(20, 34, 26, 0.28),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.glass-panel {
  position: relative;
  border-radius: 30px;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.42));
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  backdrop-filter: blur(18px) saturate(150%);
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  box-shadow:
    0 22px 44px -26px rgba(20, 34, 26, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.95);
}

.float-card {
  transition:
    transform 420ms cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow 420ms ease;
}
.float-card:hover {
  transform: rotate(0deg) translateY(-5px) scale(1.02);
  box-shadow: 0 28px 44px -18px rgba(20, 34, 26, 0.4);
}
</style>
