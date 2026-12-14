<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import AppIcon from "../components/AppIcon.vue";
import LiquidBioVessel from "../components/LiquidBioVessel.vue";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bot,
  CheckCircle2,
  Droplets,
  Factory,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-vue-next";

const auth = useAuthStore();
const metrics = ref<any>(null);
const simLiters = ref(35);
const presets = [10, 25, 50, 75, 100];
const activeFeature = ref(0);

const simCash = computed(() => simLiters.value * 5500);
const simPoints = computed(() => simLiters.value * 10);
const simWater = computed(() => simLiters.value * 1000);
const simCo2 = computed(() => Number((simLiters.value * 2.52).toFixed(1)));

const ecosystemTags = [
  "Rumah Tangga",
  "UMKM Kuliner",
  "Armada Kurir",
  "Kilang Biofuel",
  "Voucher QR Mitra",
  "Kota Padang",
];

const proofCards = [
  {
    eyebrow: "Insentif Tunai Langsung",
    stat: "Rp 5.500",
    unit: "/ liter",
    desc: "Setiap liter minyak bersih langsung menjadi saldo Rupiah di buku besar terverifikasi.",
    badge: "Saldo & Pencairan",
    previewTitle: "Kredit Otomatis",
    previewSub: "+Rp 137.500 · 25,0 L diterima",
    icon: Wallet,
  },
  {
    eyebrow: "Proteksi Lingkungan",
    stat: "1 : 1.000",
    unit: "liter air",
    desc: "Mencegah 1 liter jelantah terbuang berarti melindungi hingga 1.000 liter air bersih.",
    badge: "Dampak Ekologis",
    previewTitle: "Estimasi Air Terlindungi",
    previewSub: "25.000 L air bebas polusi minyak",
    icon: Droplets,
  },
  {
    eyebrow: "Transparansi & Poin",
    stat: "100%",
    unit: "terlacak",
    desc: "Buku besar append-only dan voucher QR bertanda tangan kriptografis HMAC.",
    badge: "Ledger & Voucher QR",
    previewTitle: "Voucher QR Terverifikasi",
    previewSub: "250 Green Points siap ditukar",
    icon: ShieldCheck,
  },
];

const featureShowcase = [
  {
    title: "Penjemputan Terjadwal per Zona",
    desc: "Pilih zona aktif Kota Padang dan kunci slot jam penjemputan tanpa antre atau menebak waktu kurir datang.",
    badge: "Jadwal & Slot",
    cardTitle: "Slot Penjemputan Tersedia",
    cardMetric: "Padang Barat · 09:00–12:00",
    rows: [
      { label: "Status Zona", value: "Aktif · Tarif Rp 5.500/L" },
      { label: "Kapasitas Slot", value: "Tersisa 14 armada" },
      { label: "Estimasi Setoran", value: "12,5 Liter" },
    ],
    status: "Siap Dijadwalkan",
  },
  {
    title: "Penakaran Presisi & Persetujuan Dua Arah",
    desc: "Kurir menakar liter diterima & ditolak secara transparan. Saldo baru masuk setelah penyetor menyetujui hasil ukur.",
    badge: "Validasi Volumetrik",
    cardTitle: "Hasil Takar Kurir",
    cardMetric: "18,0 L Diterima",
    rows: [
      { label: "Diterima Bersih", value: "18,0 L (Rp 99.000)" },
      { label: "Green Points", value: "+180 pts" },
      { label: "Buku Besar", value: "Append-Only Verified" },
    ],
    status: "Menunggu Persetujuan Anda",
  },
  {
    title: "Dompet Rupiah & Katalog Voucher QR UMKM",
    desc: "Cairkan saldo Rupiah kapan saja atau tukarkan Green Points menjadi voucher QR siap pindai di merchant mitra.",
    badge: "Dompet & Reward",
    cardTitle: "Dompet JelantahKu",
    cardMetric: "Rp 245.000 · 450 pts",
    rows: [
      { label: "Voucher Sembako UMKM", value: "200 pts · Aktif" },
      { label: "Tanda Tangan QR", value: "HMAC-SHA256" },
      { label: "Riwayat Pencairan", value: "Real-time" },
    ],
    status: "Siap Dicairkan",
  },
  {
    title: "Asisten JelaBot & Pelacakan Kilang Biofuel",
    desc: "Tanya tarif, cek saldo, dan pantau perjalanan batch jelantah hingga masuk ke tangki fasilitas biodiesel.",
    badge: "Hilir Terlacak",
    cardTitle: "Batch Kilang Biofuel",
    cardMetric: "Batch #JK-2026-04",
    rows: [
      { label: "Volume Batch", value: "1.240 Liter" },
      { label: "Tujuan Pengolah", value: "Fasilitas Biodiesel" },
      { label: "Asisten Virtual", value: "JelaBot Online 24/7" },
    ],
    status: "Tersalur ke Kilang",
  },
];

const calculatorBenefits = [
  {
    icon: Zap,
    title: "Tarif Jelas di Awal",
    desc: "Lihat nilai Rupiah dan Green Points per liter sebelum memesan penjemputan.",
  },
  {
    icon: ShieldCheck,
    title: "Tanpa Potongan Tersembunyi",
    desc: "Setiap kredit tercatat di buku besar yang tidak bisa diubah sepihak.",
  },
  {
    icon: QrCode,
    title: "Voucher QR Instan",
    desc: "Tukarkan poin langsung menjadi kode QR yang diverifikasi di merchant mitra.",
  },
  {
    icon: Bot,
    title: "Dibantu JelaBot",
    desc: "Cek estimasi setoran, zona, dan promo aktif langsung lewat chatbot.",
  },
];

const roleCards = [
  {
    tag: "Untuk Warga",
    title: "Rumah Tangga",
    desc: "Kumpulkan minyak goreng bekas dapur, pesan kurir ke rumah, dan nikmati saldo + poin.",
    img: "/images/step-pickup.svg",
    appIcon: "household",
    to: "/masuk",
  },
  {
    tag: "Untuk Kuliner",
    title: "UMKM & Lencana Hijau",
    desc: "Kelola limbah minyak usaha secara rutin dan raih progres Lencana Hijau terverifikasi.",
    img: "/images/step-merchant.svg",
    appIcon: "umkm",
    to: "/katalog",
  },
  {
    tag: "Untuk Lapangan",
    title: "Armada Kurir",
    desc: "Pantau daftar tugas penjemputan per zona, tandai perjalanan, dan catat liter akurat.",
    img: "/images/step-wallet.jpg",
    appIcon: "courier",
    to: "/kurir",
  },
  {
    tag: "Untuk Pengolah",
    title: "Fasilitas Biofuel",
    desc: "Terima batch pengiriman minyak jelantah dan pantau kapasitas tangki penampungan.",
    img: "/images/step-biofuel.webp",
    appIcon: "factory",
    to: "/fasilitas",
  },
];

const steps = [
  {
    n: "01",
    img: "/images/step-pickup.svg",
    tag: "Jadwal Transparan",
    title: "Kunci Slot Penjemputan",
    body: "Pilih zona aktif Kota Padang, tinjau tarif resmi per liter, dan kunci kapasitas jadwal secara instan.",
  },
  {
    n: "02",
    img: "/images/step-wallet.jpg",
    tag: "Ukur Volumetrik",
    title: "Validasi & Kredit Instan",
    body: "Petugas menakar liter aktual di lokasi — begitu disetujui, saldo Rupiah & Green Points otomatis tercatat.",
  },
  {
    n: "03",
    img: "/images/step-merchant.svg",
    tag: "Sirkular Lokal",
    title: "Belanja Voucher QR UMKM",
    body: "Konversi Green Points menjadi voucher QR kriptografis siap pakai di jaringan merchant mitra.",
  },
  {
    n: "04",
    img: "/images/step-biofuel.webp",
    tag: "Hilir Terlacak",
    title: "Konversi Energi Biofuel",
    body: "Setiap tetes jelantah dialokasikan ke batch kilang pengolah demi mencegah pencemaran air bersih.",
  },
];

let revealObserver: IntersectionObserver | null = null;

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

onMounted(async () => {
  try {
    metrics.value = await apiFetch("/dashboard");
  } catch {
    // ignore
  }

  const els = document.querySelectorAll(".scroll-reveal");
  if ("IntersectionObserver" in window) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver?.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" }
    );
    els.forEach((el) => revealObserver?.observe(el));
  } else {
    els.forEach((el) => el.classList.add("is-visible"));
  }
});

onBeforeUnmount(() => {
  revealObserver?.disconnect();
});
</script>

<template>
  <div class="lp-root space-y-16 pb-2">
    <!-- ===================================================================
         1. CENTERED EDITORIAL HERO + FLOATING DASHBOARD PREVIEW
         =================================================================== -->
    <section class="lp-hero relative overflow-hidden px-5 pb-8 sm:px-10 sm:pb-12">
      <div class="lp-hero-glow" aria-hidden="true"></div>

      <div class="relative z-10 mx-auto max-w-3xl text-center">
        <div class="lp-hero-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em]">
          <span class="h-2 w-2 rounded-full bg-[#22C55E] live-pulse-dot"></span>
          <span>Ekosistem Bio-Sirkular · Kota Padang</span>
        </div>

        <h1 class="lp-hero-title mt-5 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
          Ubah jelantah jadi
          <em class="font-editorial-italic text-eco-gradient">energi bersih</em>
          dan nilai ekonomi.
        </h1>

        <p class="lp-hero-sub mx-auto mt-4 max-w-2xl text-sm leading-relaxed sm:text-base">
          Setor minyak goreng bekas dari dapur rumah tangga atau UMKM, pantau penakaran transparan di lokasi, dan ubah setiap liter menjadi saldo Rupiah, Green Points, serta bahan bakar nabati.
        </p>

        <div class="mt-7 flex flex-wrap items-center justify-center gap-3">
          <router-link
            v-magnetic
            :to="auth.isAuthenticated ? '/dashboard' : '/masuk'"
            class="btn-lime inline-flex items-center gap-2 px-7 py-3.5 text-sm"
          >
            <LayoutDashboard class="h-4 w-4" />
            {{ auth.isAuthenticated ? "Buka Ruang Kendali" : "Mulai Setor Jelantah" }}
            <ArrowRight class="h-4 w-4" />
          </router-link>

          <button
            type="button"
            class="lp-hero-sec-btn inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold cursor-pointer"
            @click="scrollToSection('kalkulator-jelantah')"
          >
            Hitung Estimasi Nilai
          </button>
        </div>
      </div>

      <!-- Product Showcase Preview Card -->
      <div class="relative z-10 mx-auto mt-10 max-w-4xl">
        <div class="lp-preview grid gap-4 rounded-[26px] p-4 sm:p-5 md:grid-cols-12">
          <!-- Left live summary -->
          <div class="lp-preview-box flex flex-col justify-between rounded-2xl p-5 md:col-span-6">
            <div>
              <div class="flex items-center justify-between">
                <span class="lp-accent-label text-[11px] font-bold uppercase tracking-[0.14em]">
                  Ringkasan Platform
                </span>
                <span class="lp-status-live rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                  ● Live System
                </span>
              </div>
              <div class="lp-preview-number mt-3 font-mono text-3xl font-extrabold">
                <AnimatedNumber
                  :value="Number(metrics?.collected?.total_credited_l || 1284.5)"
                  :decimals="1"
                  suffix=" L"
                />
              </div>
              <p class="lp-muted mt-1 text-xs">
                Total minyak jelantah tersalur &amp; tercatat di buku besar
              </p>
            </div>

            <div class="mt-5 grid grid-cols-2 gap-2.5">
              <div class="lp-preview-mini rounded-xl p-3">
                <div class="lp-muted text-[10px] font-semibold uppercase tracking-wider">
                  Air Terlindungi
                </div>
                <div class="lp-accent-teal mt-0.5 font-mono text-sm font-bold">
                  <AnimatedNumber
                    :value="Number(metrics?.impact?.water?.value_l || 1284500)"
                    suffix=" L"
                  />
                </div>
              </div>
              <div class="lp-preview-mini rounded-xl p-3">
                <div class="lp-muted text-[10px] font-semibold uppercase tracking-wider">
                  Green Points
                </div>
                <div class="lp-accent-gold mt-0.5 font-mono text-sm font-bold">
                  <AnimatedNumber
                    :value="Number(metrics?.points_and_vouchers?.points_issued || 12845)"
                    suffix=" pts"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Right live activity feed -->
          <div class="lp-preview-box flex flex-col justify-between rounded-2xl p-5 md:col-span-6">
            <div class="flex items-center justify-between">
              <span class="lp-preview-heading text-xs font-bold">Aktivitas Alur Sirkular</span>
              <router-link to="/leaderboard" class="lp-accent-gold text-[11px] font-bold hover:underline">
                Papan Peringkat →
              </router-link>
            </div>

            <div class="mt-3 space-y-2.5">
              <div class="lp-preview-mini flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="lp-icon-amber flex h-7 w-7 items-center justify-center rounded-lg">
                    <Wallet class="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div class="lp-preview-heading font-bold">Setoran Disetujui</div>
                    <div class="lp-muted text-[10px]">Rumah Tangga · 12,0 L</div>
                  </div>
                </div>
                <span class="lp-accent-green font-mono font-bold">+Rp 66.000</span>
              </div>

              <div class="lp-preview-mini flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="lp-icon-teal flex h-7 w-7 items-center justify-center rounded-lg">
                    <QrCode class="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div class="lp-preview-heading font-bold">Tukar Voucher UMKM</div>
                    <div class="lp-muted text-[10px]">QR Terverifikasi HMAC</div>
                  </div>
                </div>
                <span class="lp-accent-gold font-mono font-bold">-200 pts</span>
              </div>

              <div class="lp-preview-mini flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="lp-icon-sage flex h-7 w-7 items-center justify-center rounded-lg">
                    <Factory class="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div class="lp-preview-heading font-bold">Batch Kilang Biofuel</div>
                    <div class="lp-muted text-[10px]">Diterima Fasilitas</div>
                  </div>
                </div>
                <span class="lp-accent-teal font-mono font-bold">Terlacak</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Ecosystem Trust Strip -->
      <div class="lp-trust-strip relative z-10 mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-5 text-xs font-semibold">
        <span class="lp-accent-label text-[10px] font-bold uppercase tracking-[0.16em]">Terhubung penuh:</span>
        <span v-for="tag in ecosystemTags" :key="tag" class="inline-flex items-center gap-1.5">
          <span class="h-1.5 w-1.5 rounded-full bg-[#FBBF24]"></span>
          {{ tag }}
        </span>
      </div>
    </section>

    <!-- ===================================================================
         2. 3 BIG PROOF CARDS (VISUAL + BOLD STAT + EXPLANATION)
         =================================================================== -->
    <section class="scroll-reveal space-y-6">
      <div class="grid gap-5 md:grid-cols-3">
        <article
          v-for="card in proofCards"
          :key="card.eyebrow"
          v-spotlight
          class="wise-card group flex flex-col justify-between rounded-[26px] p-5 transition-transform duration-300 hover:-translate-y-1"
        >
          <div class="relative z-10 rounded-2xl border border-[var(--jk-line)] bg-[var(--jk-tile-soft)] p-4">
            <div class="flex items-center justify-between">
              <span class="lp-pill-amber rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                {{ card.badge }}
              </span>
              <component :is="card.icon" class="lp-accent-label h-4 w-4" />
            </div>
            <div class="mt-4 rounded-xl border border-[var(--jk-line)] bg-[var(--jk-tile-solid)] p-3 shadow-2xs">
              <div class="text-xs font-bold text-[var(--jk-ink)]">{{ card.previewTitle }}</div>
              <div class="lp-accent-label mt-0.5 text-[11px] font-medium">{{ card.previewSub }}</div>
            </div>
          </div>

          <div class="relative z-10 mt-5">
            <div class="flex items-baseline gap-1.5">
              <span class="font-display text-3xl font-extrabold tracking-tight text-[var(--jk-ink)]">
                {{ card.stat }}
              </span>
              <span class="lp-accent-label text-xs font-bold">{{ card.unit }}</span>
            </div>
            <h3 class="mt-1 text-sm font-bold text-[var(--jk-ink)]">{{ card.eyebrow }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-[var(--jk-ink-2)]">{{ card.desc }}</p>
          </div>
        </article>
      </div>
    </section>

    <!-- ===================================================================
         3. BREATHING STATEMENT + QUICK JUMP PILLS
         =================================================================== -->
    <section class="scroll-reveal mx-auto max-w-3xl py-4 text-center">
      <span class="lp-accent-label font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
        Mengapa JelantahKu
      </span>
      <h2 class="mt-2 text-2xl font-extrabold leading-snug text-[var(--jk-ink)] sm:text-4xl">
        Minyak bekas tidak seharusnya mencemari saluran air.
        <span class="lp-accent-label">JelantahKu membuatnya bernilai, terlacak, dan berdampak.</span>
      </h2>
      <div class="mt-6 flex flex-wrap justify-center gap-2.5">
        <button type="button" class="lp-jump-pill" @click="scrollToSection('fitur-utama')">
          <Sparkles class="h-3.5 w-3.5 text-[#D97706]" />
          Fitur Utama
        </button>
        <button type="button" class="lp-jump-pill" @click="scrollToSection('kalkulator-jelantah')">
          <Droplets class="lp-accent-label h-3.5 w-3.5" />
          Kalkulator Nilai
        </button>
        <button type="button" class="lp-jump-pill" @click="scrollToSection('untuk-semua-peran')">
          <Award class="lp-accent-label h-3.5 w-3.5" />
          Semua Peran
        </button>
        <button type="button" class="lp-jump-pill" @click="scrollToSection('alur-kerja')">
          <BadgeCheck class="lp-accent-label h-3.5 w-3.5" />
          Cara Kerja
        </button>
      </div>
    </section>

    <!-- ===================================================================
         4. INTERACTIVE FEATURE SWITCHER (LEFT TABS + RIGHT DYNAMIC PREVIEW)
         =================================================================== -->
    <section id="fitur-utama" class="scroll-reveal grid items-center gap-8 rounded-[32px] border border-[var(--jk-tile-border)] bg-[var(--jk-tile)] p-6 sm:p-10 lg:grid-cols-12">
      <div class="space-y-4 lg:col-span-6">
        <span class="lp-accent-label font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
          Fitur Terintegrasi
        </span>
        <h2 class="text-2xl font-extrabold leading-tight text-[var(--jk-ink)] sm:text-3xl">
          Semua alur setoran &amp; imbalan dalam satu platform
        </h2>
        <p class="text-sm leading-relaxed text-[var(--jk-ink-2)]">
          Pilih fitur di bawah untuk melihat bagaimana setiap tahapan bekerja secara otomatis dari rumah Anda hingga ke kilang biofuel.
        </p>

        <div class="space-y-2 pt-2">
          <button
            v-for="(item, idx) in featureShowcase"
            :key="item.title"
            type="button"
            class="w-full rounded-2xl border p-4 text-left transition-all duration-300 cursor-pointer"
            :class="
              activeFeature === idx
                ? 'border-[#68B0AB] bg-[var(--jk-tile-solid)] shadow-md'
                : 'border-transparent bg-transparent hover:border-[var(--jk-line)] hover:bg-[var(--jk-tile-soft)]/70'
            "
            @click="activeFeature = idx"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-extrabold text-[var(--jk-ink)]">{{ item.title }}</span>
              <span
                class="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                :class="
                  activeFeature === idx
                    ? 'lp-tab-badge-active'
                    : 'bg-[var(--jk-tile-soft)] text-[var(--jk-ink-3)]'
                "
              >
                {{ item.badge }}
              </span>
            </div>
            <p
              v-if="activeFeature === idx"
              class="mt-1.5 text-xs leading-relaxed text-[var(--jk-ink-2)]"
            >
              {{ item.desc }}
            </p>
          </button>
        </div>
      </div>

      <!-- Right Dynamic Preview Window -->
      <div class="lg:col-span-6">
        <div class="lp-showcase-card bento-organic p-6 sm:p-8">
          <div class="lp-card-divider flex items-center justify-between pb-4">
            <div>
              <span class="lp-accent-gold font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                {{ featureShowcase[activeFeature].badge }}
              </span>
              <h3 class="lp-preview-heading mt-1 text-lg font-extrabold">
                {{ featureShowcase[activeFeature].cardTitle }}
              </h3>
            </div>
            <span class="lp-status-live rounded-full px-3 py-1 text-[11px] font-bold">
              {{ featureShowcase[activeFeature].status }}
            </span>
          </div>

          <div class="lp-preview-box mt-5 rounded-2xl p-5">
            <div class="lp-muted text-[11px] font-semibold uppercase tracking-wider">
              Sorotan Data
            </div>
            <div class="lp-accent-gold mt-1 font-mono text-2xl font-extrabold sm:text-3xl">
              {{ featureShowcase[activeFeature].cardMetric }}
            </div>

            <div class="mt-4 space-y-2.5">
              <div
                v-for="row in featureShowcase[activeFeature].rows"
                :key="row.label"
                class="lp-preview-mini flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs"
              >
                <span class="lp-muted">{{ row.label }}</span>
                <span class="lp-preview-heading font-bold">{{ row.value }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ===================================================================
         5. INTERACTIVE CONVERSION CALCULATOR + 2x2 BENEFITS GRID
         =================================================================== -->
    <section id="kalkulator-jelantah" class="scroll-reveal grid items-center gap-8 lg:grid-cols-12">
      <!-- Left: Interactive Sloshing Bio-Vessel Calculator -->
      <div class="lp-calc-card bento-organic p-6 sm:p-7 lg:col-span-6">
        <div class="lp-card-divider relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4">
          <div>
            <span class="lp-accent-gold font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
              Kalkulator JelantahKu
            </span>
            <h3 class="lp-preview-heading mt-0.5 text-xl font-extrabold">
              Simulasi Konversi <em class="font-editorial-italic lp-accent-gold">Volumetrik</em>
            </h3>
          </div>
          <div class="flex gap-1.5">
            <button
              v-for="p in presets"
              :key="p"
              type="button"
              @click="simLiters = p"
              class="rounded-full px-2.5 py-1 font-mono text-[11px] font-bold transition cursor-pointer"
              :class="simLiters === p ? 'lp-preset-active' : 'lp-preset-idle'"
            >
              {{ p }}L
            </button>
          </div>
        </div>

        <div class="relative z-10 mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <div class="lp-vessel-wrap">
            <LiquidBioVessel :liters="simLiters" :max-liters="100" label="Minyak Jelantah" />
          </div>

          <div class="w-full flex-1 space-y-4">
            <div>
              <div class="flex items-baseline justify-between">
                <span class="lp-muted text-xs font-medium">Geser Volume Minyak</span>
                <span class="lp-accent-gold font-mono text-2xl font-extrabold">{{ simLiters }} Liter</span>
              </div>
              <input
                v-model.number="simLiters"
                type="range"
                min="2"
                max="100"
                class="bio-range mt-2.5 w-full cursor-pointer"
              />
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div class="lp-preview-mini rounded-2xl p-3">
                <div class="lp-muted text-[10px] font-semibold uppercase tracking-wider">Nilai Rupiah</div>
                <div class="lp-accent-gold mt-0.5 font-mono text-base font-bold">
                  <AnimatedNumber :value="simCash" prefix="Rp " />
                </div>
              </div>
              <div class="lp-preview-mini rounded-2xl p-3">
                <div class="lp-muted text-[10px] font-semibold uppercase tracking-wider">Green Points</div>
                <div class="lp-preview-heading mt-0.5 font-mono text-base font-bold">
                  <AnimatedNumber :value="simPoints" suffix=" pts" />
                </div>
              </div>
              <div class="lp-preview-mini rounded-2xl p-3">
                <div class="lp-muted text-[10px] font-semibold uppercase tracking-wider">Air Diselamatkan</div>
                <div class="lp-accent-teal mt-0.5 font-mono text-base font-bold">
                  <AnimatedNumber :value="simWater" suffix=" L" />
                </div>
              </div>
              <div class="lp-preview-mini rounded-2xl p-3">
                <div class="lp-muted text-[10px] font-semibold uppercase tracking-wider">Reduksi CO₂e</div>
                <div class="lp-preview-heading mt-0.5 font-mono text-base font-bold">
                  <AnimatedNumber :value="simCo2" :decimals="1" suffix=" kg" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: 2x2 Clear Benefits Grid -->
      <div class="space-y-5 lg:col-span-6">
        <div>
          <span class="lp-accent-label font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
            Keuntungan Penyetor
          </span>
          <h2 class="mt-1 text-2xl font-extrabold text-[var(--jk-ink)] sm:text-3xl">
            Ketahui nilai pasti setiap liter jelantah Anda
          </h2>
          <p class="mt-2 text-sm leading-relaxed text-[var(--jk-ink-2)]">
            Hitung estimasi imbalan secara langsung sebelum kurir menjemput — adil bagi warga, menguntungkan bagi UMKM, dan aman bagi lingkungan.
          </p>
        </div>

        <div class="grid gap-3.5 sm:grid-cols-2">
          <div
            v-for="b in calculatorBenefits"
            :key="b.title"
            class="rounded-2xl border border-[var(--jk-tile-border)] bg-[var(--jk-tile)] p-4 shadow-2xs transition hover:-translate-y-0.5"
          >
            <div class="lp-icon-amber flex h-9 w-9 items-center justify-center rounded-xl">
              <component :is="b.icon" class="h-4 w-4" />
            </div>
            <h3 class="mt-3 text-sm font-extrabold text-[var(--jk-ink)]">{{ b.title }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-[var(--jk-ink-2)]">{{ b.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ===================================================================
         6. BUILT FOR EVERY ROLE (4-CARD ROLE SHOWCASE)
         =================================================================== -->
    <section id="untuk-semua-peran" class="scroll-reveal space-y-6">
      <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <span class="lp-accent-label font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
            Ekosistem Multi-Peran
          </span>
          <h2 class="mt-1 text-2xl font-extrabold text-[var(--jk-ink)] sm:text-3xl">
            Dirancang untuk setiap peran di rantai <em class="font-editorial-italic text-eco-gradient">sirkular</em>
          </h2>
        </div>
        <router-link
          to="/katalog"
          class="lp-accent-label inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
        >
          Jelajahi Katalog Reward →
        </router-link>
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <router-link
          v-for="role in roleCards"
          :key="role.title"
          :to="role.to"
          v-spotlight
          class="wise-card group flex flex-col justify-between rounded-[24px] p-5 transition-all duration-300 hover:-translate-y-1"
        >
          <div class="relative z-10">
            <div class="flex items-center justify-between">
              <span class="lp-accent-label font-mono text-[10px] font-bold uppercase tracking-wider">
                {{ role.tag }}
              </span>
              <AppIcon :name="role.appIcon" :size="28" />
            </div>
            <h3 class="mt-2 text-base font-extrabold text-[var(--jk-ink)]">{{ role.title }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-[var(--jk-ink-2)]">{{ role.desc }}</p>
          </div>

          <div class="lp-role-thumb relative z-10 mt-4 overflow-hidden rounded-2xl border border-[var(--jk-line)]">
            <img
              :src="role.img"
              :alt="role.title"
              class="h-28 w-full object-cover transition-transform duration-700 group-hover:scale-106"
            />
          </div>
        </router-link>
      </div>
    </section>

    <!-- ===================================================================
         7. 4-STEP TRANSPARENT WORKFLOW
         =================================================================== -->
    <section id="alur-kerja" class="scroll-reveal space-y-6">
      <div>
        <span class="lp-accent-label font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
          Cara Kerja
        </span>
        <h2 class="mt-1 text-2xl font-extrabold text-[var(--jk-ink)] sm:text-3xl">
          Empat langkah mudah dari dapur hingga menjadi biofuel
        </h2>
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article
          v-for="step in steps"
          :key="step.n"
          class="rounded-[24px] border border-[var(--jk-tile-border)] bg-[var(--jk-tile)] p-5 shadow-2xs transition hover:-translate-y-0.5"
        >
          <div class="flex items-center justify-between">
            <span class="lp-step-tag rounded-full px-3 py-0.5 text-[10px] font-bold">
              {{ step.tag }}
            </span>
            <span class="font-display text-2xl font-extrabold italic text-[#68B0AB]">
              {{ step.n }}
            </span>
          </div>
          <h3 class="mt-3 text-base font-bold text-[var(--jk-ink)]">{{ step.title }}</h3>
          <p class="mt-1.5 text-xs leading-relaxed text-[var(--jk-ink-2)]">{{ step.body }}</p>
          <div class="lp-accent-label mt-3 flex items-center gap-1.5 text-[11px] font-bold">
            <CheckCircle2 class="h-3.5 w-3.5" />
            Terverifikasi di sistem
          </div>
        </article>
      </div>
    </section>

    <!-- ===================================================================
         8. ATMOSPHERIC FINAL CTA
         =================================================================== -->
    <section
      v-spotlight="{ tilt: false }"
      class="scroll-reveal lp-cta-banner bento-organic flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-11"
    >
      <div class="relative z-10 max-w-xl">
        <span class="lp-accent-label font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
          Bergabung Dalam Gerakan Sirkular
        </span>
        <h2 class="lp-preview-heading mt-1.5 text-2xl font-extrabold sm:text-3xl">
          Siap menyalurkan jelantah menjadi <em class="font-editorial-italic text-eco-gradient">dampak nyata?</em>
        </h2>
        <p class="lp-muted mt-1.5 text-sm">
          Buka akun gratis, cek zona aktif Kota Padang, dan jadwalkan penjemputan pertama Anda dalam hitungan detik.
        </p>
      </div>
      <div class="relative z-10 flex flex-wrap gap-3">
        <router-link
          v-magnetic
          :to="auth.isAuthenticated ? '/dashboard' : '/masuk'"
          class="btn-lime shrink-0 inline-flex items-center gap-2 px-7 py-3.5 text-sm"
        >
          {{ auth.isAuthenticated ? "Buka Dasbor" : "Masuk / Daftar Akun" }}
          <ArrowRight class="h-4 w-4" />
        </router-link>
        <router-link
          to="/katalog"
          class="lp-hero-sec-btn inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold"
        >
          Jelajahi Katalog UMKM
        </router-link>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* ==========================================================================
   LIGHT MODE (BRIGHT DAYLIGHT BOTANICAL EDITORIAL)
   ========================================================================== */
.lp-hero {
  margin-top: -122px;
  padding-top: 108px;
  border-radius: 0 28px 34px 34px;
  background:
    radial-gradient(85% 70% at 50% 0%, rgba(143, 192, 169, 0.34), transparent 62%),
    linear-gradient(165deg, #fffdf7 0%, #f5efe0 54%, #e5efe3 100%);
  border: 1px solid rgba(143, 192, 169, 0.55);
  border-top: 0;
  box-shadow: 0 24px 56px -28px rgba(30, 53, 38, 0.16);
}

@media (max-width: 760px) {
  .lp-hero {
    margin-top: -102px;
    padding-top: 96px;
    border-radius: 22px 22px 28px 28px;
  }
}

.lp-hero-glow {
  position: absolute;
  top: -120px;
  left: 50%;
  width: 560px;
  height: 320px;
  transform: translateX(-50%);
  border-radius: 9999px;
  background: radial-gradient(circle, rgba(251, 191, 36, 0.24), rgba(104, 176, 171, 0.18) 55%, transparent 75%);
  filter: blur(36px);
  pointer-events: none;
}

.lp-hero-pill {
  border: 1px solid rgba(74, 124, 89, 0.28);
  background: rgba(255, 255, 255, 0.85);
  color: #1e3526;
  box-shadow: 0 4px 14px -6px rgba(30, 53, 38, 0.15);
}

.lp-hero-title {
  color: #1e3526;
}

.lp-hero-sub {
  color: #3d5b47;
}

.lp-hero-sec-btn {
  border: 1px solid rgba(74, 124, 89, 0.32);
  background: rgba(255, 255, 255, 0.9);
  color: #1e3526;
  box-shadow: 0 6px 18px -10px rgba(30, 53, 38, 0.2);
  transition: transform 0.25s ease, background-color 0.25s ease;
}

.lp-hero-sec-btn:hover {
  background: #ffffff;
  transform: translateY(-1px);
}

.lp-preview {
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid rgba(143, 192, 169, 0.52);
  box-shadow: 0 24px 48px -24px rgba(30, 53, 38, 0.22);
  backdrop-filter: blur(14px);
}

.lp-preview-box {
  background: #f5f7f1;
  border: 1px solid rgba(143, 192, 169, 0.4);
}

.lp-preview-mini {
  background: #ffffff;
  border: 1px solid rgba(11, 31, 28, 0.08);
}

.lp-preview-heading {
  color: #1e3526;
}

.lp-preview-number {
  color: #16291d;
}

.lp-muted {
  color: #4b685a;
}

.lp-accent-label {
  color: #4a7c59;
}

.lp-accent-teal {
  color: #2f7d76;
}

.lp-accent-gold {
  color: #b45309;
}

.lp-accent-green {
  color: #15803d;
}

.lp-status-live {
  background: #dcfce7;
  color: #166534;
}

.lp-pill-amber,
.lp-icon-amber {
  background: #fef3c7;
  color: #92400e;
}

.lp-icon-teal {
  background: #dff3f1;
  color: #1f6b65;
}

.lp-icon-sage {
  background: #e5efe3;
  color: #1e3526;
}

.lp-step-tag {
  background: rgba(200, 213, 185, 0.65);
  color: #1e3526;
}

.lp-trust-strip {
  border-top: 1px solid rgba(74, 124, 89, 0.16);
  color: #3d5b47;
}

.lp-tab-badge-active {
  background: #1e3526;
  color: #fde68a;
}

.lp-showcase-card,
.lp-calc-card {
  background:
    radial-gradient(circle at 88% 15%, rgba(104, 176, 171, 0.16), transparent 48%),
    linear-gradient(145deg, #fffdf7 0%, #eef5ec 100%);
  border: 1.5px solid rgba(143, 192, 169, 0.55);
  box-shadow: 0 22px 46px -22px rgba(30, 53, 38, 0.18);
}

.lp-card-divider {
  border-bottom: 1px solid rgba(74, 124, 89, 0.18);
}

.lp-preset-active {
  background: #1e3526;
  color: #fde68a;
  box-shadow: 0 4px 10px -4px rgba(30, 53, 38, 0.45);
}

.lp-preset-idle {
  background: rgba(255, 255, 255, 0.85);
  color: #3d5b47;
  border: 1px solid rgba(74, 124, 89, 0.22);
}

.lp-preset-idle:hover {
  background: #ffffff;
}

.lp-vessel-wrap :deep(span.text-\[\#FDE68A\]) {
  color: #4a7c59;
}

.lp-role-thumb {
  background: #faf3dd;
}

.lp-cta-banner {
  background:
    radial-gradient(circle at 88% 15%, rgba(104, 176, 171, 0.2), transparent 50%),
    linear-gradient(135deg, #f3f7ef 0%, #e4efe2 55%, #faf3dd 100%);
  border: 1.5px solid rgba(143, 192, 169, 0.65);
  box-shadow: 0 24px 48px -24px rgba(30, 53, 38, 0.18);
}

.lp-jump-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 700;
  background: var(--jk-tile-solid);
  color: var(--jk-ink);
  border: 1px solid var(--jk-line);
  box-shadow: 0 4px 12px -6px rgba(11, 31, 28, 0.14);
  cursor: pointer;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease;
}

.lp-jump-pill:hover {
  transform: translateY(-2px);
  border-color: #68b0ab;
}

/* Smooth Scroll Reveal */
.scroll-reveal {
  opacity: 0;
  transform: translateY(22px);
  transition:
    opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.scroll-reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .scroll-reveal {
    opacity: 1;
    transform: none;
    transition: none;
  }
}

.bio-range {
  -webkit-appearance: none;
  appearance: none;
  height: 7px;
  border-radius: 9999px;
  background: rgba(74, 124, 89, 0.22);
  outline: none;
}

.bio-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  background: #fbbf24;
  border: 3px solid #faf3dd;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
  transition: transform 0.18s ease, background-color 0.18s ease;
}

.bio-range::-webkit-slider-thumb:hover {
  transform: scale(1.16);
  background: #fde047;
}

.bio-range::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  background: #fbbf24;
  border: 3px solid #faf3dd;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
}
</style>

<style>
/* ==========================================================================
   DARK MODE OVERRIDES FOR HOME LANDING PAGE (.lp-root)
   Unscoped so html.dark selectors are never stripped by Vite/LightningCSS.
   ========================================================================== */
html.dark .lp-root .lp-hero {
  background:
    radial-gradient(90% 80% at 50% 0%, rgba(104, 176, 171, 0.2), transparent 62%),
    linear-gradient(165deg, #05110e 0%, #0b221d 55%, #112f27 100%);
  border-color: rgba(127, 209, 190, 0.2);
  box-shadow: 0 32px 68px -28px rgba(0, 0, 0, 0.72);
}

html.dark .lp-root .lp-hero-glow {
  background: radial-gradient(circle, rgba(251, 191, 36, 0.12), rgba(104, 176, 171, 0.14) 55%, transparent 75%);
}

html.dark .lp-root .lp-hero-pill {
  border-color: rgba(143, 192, 169, 0.35);
  background: rgba(14, 38, 33, 0.85);
  color: #fde68a;
  box-shadow: none;
}

html.dark .lp-root .lp-hero-title,
html.dark .lp-root .lp-preview-heading,
html.dark .lp-root .lp-preview-number {
  color: #faf3dd;
}

html.dark .lp-root .lp-hero-sub {
  color: #c8d5b9;
}

html.dark .lp-root .lp-hero-sec-btn {
  border-color: rgba(143, 192, 169, 0.3);
  background: rgba(19, 47, 41, 0.75);
  color: #faf3dd;
  box-shadow: none;
}

html.dark .lp-root .lp-hero-sec-btn:hover {
  background: rgba(29, 68, 60, 0.9);
}

html.dark .lp-root .lp-preview {
  background: rgba(6, 19, 16, 0.9);
  border-color: rgba(127, 209, 190, 0.2);
  box-shadow: 0 28px 56px -22px rgba(0, 0, 0, 0.75);
}

html.dark .lp-root .lp-preview-box {
  background: rgba(16, 40, 35, 0.75);
  border-color: rgba(127, 209, 190, 0.14);
}

html.dark .lp-root .lp-preview-mini {
  background: rgba(10, 27, 23, 0.85);
  border-color: rgba(127, 209, 190, 0.12);
}

html.dark .lp-root .lp-muted {
  color: #bdd8cf;
}

html.dark .lp-root .lp-accent-label {
  color: #8fc0a9;
}

html.dark .lp-root .lp-accent-teal {
  color: #68b0ab;
}

html.dark .lp-root .lp-accent-gold {
  color: #fde047;
}

html.dark .lp-root .lp-accent-green {
  color: #86efac;
}

html.dark .lp-root .lp-status-live {
  background: rgba(74, 222, 128, 0.16);
  color: #86efac;
}

html.dark .lp-root .lp-pill-amber,
html.dark .lp-root .lp-icon-amber {
  background: rgba(251, 191, 36, 0.16);
  color: #fde68a;
}

html.dark .lp-root .lp-icon-teal {
  background: rgba(104, 176, 171, 0.2);
  color: #8fc0a9;
}

html.dark .lp-root .lp-icon-sage {
  background: rgba(143, 192, 169, 0.18);
  color: #faf3dd;
}

html.dark .lp-root .lp-step-tag {
  background: rgba(104, 176, 171, 0.18);
  color: #8fc0a9;
}

html.dark .lp-root .lp-trust-strip {
  border-top-color: rgba(127, 209, 190, 0.14);
  color: #bdd8cf;
}

html.dark .lp-root .lp-tab-badge-active {
  background: #fbbf24;
  color: #0b1f1c;
}

html.dark .lp-root .lp-showcase-card,
html.dark .lp-root .lp-calc-card {
  background:
    radial-gradient(circle at 88% 15%, rgba(104, 176, 171, 0.18), transparent 48%),
    linear-gradient(145deg, #091c18 0%, #112f28 100%);
  border-color: rgba(127, 209, 190, 0.2);
  box-shadow: 0 26px 54px -20px rgba(0, 0, 0, 0.7);
}

html.dark .lp-root .lp-card-divider {
  border-bottom-color: rgba(127, 209, 190, 0.14);
}

html.dark .lp-root .lp-preset-active {
  background: #fbbf24;
  color: #16291d;
}

html.dark .lp-root .lp-preset-idle {
  background: rgba(16, 40, 35, 0.85);
  color: rgba(250, 243, 221, 0.85);
  border-color: rgba(127, 209, 190, 0.18);
}

html.dark .lp-root .lp-preset-idle:hover {
  background: rgba(26, 62, 54, 0.95);
}

html.dark .lp-root .lp-vessel-wrap span {
  color: #fde68a;
}

html.dark .lp-root .lp-role-thumb {
  background: #0c211d;
}

html.dark .lp-root .lp-role-thumb img {
  filter: brightness(0.84) contrast(1.06);
}

html.dark .lp-root .lp-cta-banner {
  background:
    radial-gradient(circle at 88% 15%, rgba(104, 176, 171, 0.2), transparent 50%),
    linear-gradient(140deg, #081b17 0%, #113028 55%, #173f35 100%);
  border-color: rgba(127, 209, 190, 0.22);
  box-shadow: 0 28px 58px -22px rgba(0, 0, 0, 0.72);
}

html.dark .lp-root .bio-range {
  background: rgba(200, 213, 185, 0.24);
}
</style>
