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
    img: "/images/step-biofuel.jpg",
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
    img: "/images/step-biofuel.jpg",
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
  <div class="lp-root space-y-16 py-2">
    <!-- ===================================================================
         1. CENTERED EDITORIAL HERO + FLOATING DASHBOARD PREVIEW
         =================================================================== -->
    <section class="lp-hero relative overflow-hidden rounded-[34px] px-5 pt-10 pb-8 sm:px-10 sm:pt-14 sm:pb-12">
      <!-- Subtle atmospheric glow -->
      <div class="lp-hero-glow" aria-hidden="true"></div>

      <div class="relative z-10 mx-auto max-w-3xl text-center">
        <div
          class="inline-flex items-center gap-2 rounded-full border border-[#8FC0A9]/45 bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FDE68A] backdrop-blur-xs"
        >
          <span class="h-2 w-2 rounded-full bg-[#4ADE80] live-pulse-dot"></span>
          <span>Ekosistem Bio-Sirkular · Kota Padang</span>
        </div>

        <h1 class="mt-5 text-3xl font-extrabold leading-[1.08] tracking-tight text-[#FAF3DD] sm:text-5xl lg:text-[3.4rem]">
          Ubah jelantah jadi
          <em class="font-editorial-italic text-[#8FC0A9]">energi bersih</em>
          dan nilai ekonomi.
        </h1>

        <p class="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#C8D5B9] sm:text-base">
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
            class="inline-flex items-center gap-2 rounded-full border border-[#C8D5B9]/35 bg-white/10 px-6 py-3.5 text-sm font-bold text-[#FAF3DD] backdrop-blur-xs transition hover:bg-white/20 cursor-pointer"
            @click="scrollToSection('kalkulator-jelantah')"
          >
            Hitung Estimasi Nilai
          </button>
        </div>
      </div>

      <!-- Product Showcase Preview Card (inspired by centered dashboard mockup) -->
      <div class="relative z-10 mx-auto mt-10 max-w-4xl">
        <div class="grid gap-4 rounded-[26px] border border-white/15 bg-[#0d241f]/85 p-4 shadow-2xl backdrop-blur-md sm:p-5 md:grid-cols-12">
          <!-- Left live summary -->
          <div class="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-5 md:col-span-6">
            <div>
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8FC0A9]">
                  Ringkasan Platform
                </span>
                <span class="rounded-full bg-[#4ADE80]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#86EFAC]">
                  ● Live System
                </span>
              </div>
              <div class="mt-3 font-mono text-3xl font-extrabold text-[#FAF3DD]">
                <AnimatedNumber
                  :value="Number(metrics?.collected?.total_credited_l || 1284.5)"
                  :decimals="1"
                  suffix=" L"
                />
              </div>
              <p class="mt-1 text-xs text-[#C8D5B9]/80">
                Total minyak jelantah tersalur &amp; tercatat di buku besar
              </p>
            </div>

            <div class="mt-5 grid grid-cols-2 gap-2.5">
              <div class="rounded-xl bg-white/8 p-3">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]/75">
                  Air Terlindungi
                </div>
                <div class="mt-0.5 font-mono text-sm font-bold text-[#68B0AB]">
                  <AnimatedNumber
                    :value="Number(metrics?.impact?.water?.value_l || 1284500)"
                    suffix=" L"
                  />
                </div>
              </div>
              <div class="rounded-xl bg-white/8 p-3">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]/75">
                  Green Points
                </div>
                <div class="mt-0.5 font-mono text-sm font-bold text-[#FDE047]">
                  <AnimatedNumber
                    :value="Number(metrics?.points_and_vouchers?.points_issued || 12845)"
                    suffix=" pts"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Right live activity feed -->
          <div class="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-5 md:col-span-6">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-[#FAF3DD]">Aktivitas Alur Sirkular</span>
              <router-link to="/leaderboard" class="text-[11px] font-bold text-[#FDE68A] hover:underline">
                Papan Peringkat →
              </router-link>
            </div>

            <div class="mt-3 space-y-2.5">
              <div class="flex items-center justify-between rounded-xl bg-white/6 px-3.5 py-2.5 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FBBF24]/20 text-[#FDE047]">
                    <Wallet class="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div class="font-bold text-[#FAF3DD]">Setoran Disetujui</div>
                    <div class="text-[10px] text-[#C8D5B9]/75">Rumah Tangga · 12,0 L</div>
                  </div>
                </div>
                <span class="font-mono font-bold text-[#86EFAC]">+Rp 66.000</span>
              </div>

              <div class="flex items-center justify-between rounded-xl bg-white/6 px-3.5 py-2.5 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#68B0AB]/25 text-[#8FC0A9]">
                    <QrCode class="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div class="font-bold text-[#FAF3DD]">Tukar Voucher UMKM</div>
                    <div class="text-[10px] text-[#C8D5B9]/75">QR Terverifikasi HMAC</div>
                  </div>
                </div>
                <span class="font-mono font-bold text-[#FDE68A]">-200 pts</span>
              </div>

              <div class="flex items-center justify-between rounded-xl bg-white/6 px-3.5 py-2.5 text-xs">
                <div class="flex items-center gap-2.5">
                  <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8FC0A9]/25 text-[#FAF3DD]">
                    <Factory class="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div class="font-bold text-[#FAF3DD]">Batch Kilang Biofuel</div>
                    <div class="text-[10px] text-[#C8D5B9]/75">Diterima Fasilitas</div>
                  </div>
                </div>
                <span class="font-mono font-bold text-[#8FC0A9]">Terlacak</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Ecosystem Trust Strip -->
      <div class="relative z-10 mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-xs font-semibold text-[#C8D5B9]/80">
        <span class="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8FC0A9]">Terhubung penuh:</span>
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
          <!-- Visual mini UI card header -->
          <div class="relative z-10 rounded-2xl border border-[var(--jk-line)] bg-[var(--jk-tile-soft)] p-4">
            <div class="flex items-center justify-between">
              <span class="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-bold text-[#92400E]">
                {{ card.badge }}
              </span>
              <component :is="card.icon" class="h-4 w-4 text-[#4A7C59]" />
            </div>
            <div class="mt-4 rounded-xl border border-[var(--jk-line)] bg-[var(--jk-tile-solid)] p-3 shadow-2xs">
              <div class="text-xs font-bold text-[var(--jk-ink)]">{{ card.previewTitle }}</div>
              <div class="mt-0.5 text-[11px] font-medium text-[#4A7C59]">{{ card.previewSub }}</div>
            </div>
          </div>

          <div class="relative z-10 mt-5">
            <div class="flex items-baseline gap-1.5">
              <span class="font-display text-3xl font-extrabold tracking-tight text-[var(--jk-ink)]">
                {{ card.stat }}
              </span>
              <span class="text-xs font-bold text-[#4A7C59]">{{ card.unit }}</span>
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
      <span class="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7C59]">
        Mengapa JelantahKu
      </span>
      <h2 class="mt-2 text-2xl font-extrabold leading-snug text-[var(--jk-ink)] sm:text-4xl">
        Minyak bekas tidak seharusnya mencemari saluran air.
        <span class="text-[#4A7C59]">JelantahKu membuatnya bernilai, terlacak, dan berdampak.</span>
      </h2>
      <div class="mt-6 flex flex-wrap justify-center gap-2.5">
        <button type="button" class="lp-jump-pill" @click="scrollToSection('fitur-utama')">
          <Sparkles class="h-3.5 w-3.5 text-[#D97706]" />
          Fitur Utama
        </button>
        <button type="button" class="lp-jump-pill" @click="scrollToSection('kalkulator-jelantah')">
          <Droplets class="h-3.5 w-3.5 text-[#4A7C59]" />
          Kalkulator Nilai
        </button>
        <button type="button" class="lp-jump-pill" @click="scrollToSection('untuk-semua-peran')">
          <Award class="h-3.5 w-3.5 text-[#4A7C59]" />
          Semua Peran
        </button>
        <button type="button" class="lp-jump-pill" @click="scrollToSection('alur-kerja')">
          <BadgeCheck class="h-3.5 w-3.5 text-[#4A7C59]" />
          Cara Kerja
        </button>
      </div>
    </section>

    <!-- ===================================================================
         4. INTERACTIVE FEATURE SWITCHER (LEFT TABS + RIGHT DYNAMIC PREVIEW)
         =================================================================== -->
    <section id="fitur-utama" class="scroll-reveal grid items-center gap-8 rounded-[32px] border border-[var(--jk-tile-border)] bg-[var(--jk-tile)] p-6 sm:p-10 lg:grid-cols-12">
      <div class="space-y-4 lg:col-span-6">
        <span class="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7C59]">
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
                    ? 'bg-[#1E3526] text-[#FDE68A]'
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
        <div class="wise-card-forest bento-organic p-6 sm:p-8">
          <div class="flex items-center justify-between border-b border-white/15 pb-4">
            <div>
              <span class="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#FDE68A]">
                {{ featureShowcase[activeFeature].badge }}
              </span>
              <h3 class="mt-1 text-lg font-extrabold text-[#FAF3DD]">
                {{ featureShowcase[activeFeature].cardTitle }}
              </h3>
            </div>
            <span class="rounded-full bg-[#4ADE80]/20 px-3 py-1 text-[11px] font-bold text-[#86EFAC]">
              {{ featureShowcase[activeFeature].status }}
            </span>
          </div>

          <div class="mt-5 rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-xs">
            <div class="text-[11px] font-semibold uppercase tracking-wider text-[#C8D5B9]">
              Sorotan Data
            </div>
            <div class="mt-1 font-mono text-2xl font-extrabold text-[#FDE047] sm:text-3xl">
              {{ featureShowcase[activeFeature].cardMetric }}
            </div>

            <div class="mt-4 space-y-2.5">
              <div
                v-for="row in featureShowcase[activeFeature].rows"
                :key="row.label"
                class="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5 text-xs"
              >
                <span class="text-[#C8D5B9]">{{ row.label }}</span>
                <span class="font-bold text-[#FAF3DD]">{{ row.value }}</span>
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
      <div class="wise-card-forest bento-organic p-6 sm:p-7 lg:col-span-6">
        <div class="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#C8D5B9]/20 pb-4">
          <div>
            <span class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#FDE68A]">
              Kalkulator JelantahKu
            </span>
            <h3 class="mt-0.5 text-xl font-extrabold text-[#FAF3DD]">
              Simulasi Konversi <em class="font-editorial-italic text-[#FBBF24]">Volumetrik</em>
            </h3>
          </div>
          <div class="flex gap-1.5">
            <button
              v-for="p in presets"
              :key="p"
              type="button"
              @click="simLiters = p"
              class="rounded-full px-2.5 py-1 font-mono text-[11px] font-bold transition cursor-pointer"
              :class="
                simLiters === p
                  ? 'bg-[#FBBF24] text-[#16291D] shadow-sm'
                  : 'bg-white/10 text-[#FAF3DD]/80 hover:bg-white/20'
              "
            >
              {{ p }}L
            </button>
          </div>
        </div>

        <div class="relative z-10 mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <LiquidBioVessel :liters="simLiters" :max-liters="100" label="Minyak Jelantah" />

          <div class="w-full flex-1 space-y-4">
            <div>
              <div class="flex items-baseline justify-between">
                <span class="text-xs font-medium text-[#C8D5B9]">Geser Volume Minyak</span>
                <span class="font-mono text-2xl font-extrabold text-[#FDE047]">{{ simLiters }} Liter</span>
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
              <div class="rounded-2xl border border-[#FDE68A]/25 bg-white/10 p-3">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Nilai Rupiah</div>
                <div class="mt-0.5 font-mono text-base font-bold text-[#FDE047]">
                  <AnimatedNumber :value="simCash" prefix="Rp " />
                </div>
              </div>
              <div class="rounded-2xl border border-[#8FC0A9]/25 bg-white/10 p-3">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Green Points</div>
                <div class="mt-0.5 font-mono text-base font-bold text-[#FAF3DD]">
                  <AnimatedNumber :value="simPoints" suffix=" pts" />
                </div>
              </div>
              <div class="rounded-2xl border border-[#8FC0A9]/25 bg-white/10 p-3">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Air Diselamatkan</div>
                <div class="mt-0.5 font-mono text-base font-bold text-[#68B0AB]">
                  <AnimatedNumber :value="simWater" suffix=" L" />
                </div>
              </div>
              <div class="rounded-2xl border border-[#8FC0A9]/25 bg-white/10 p-3">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Reduksi CO₂e</div>
                <div class="mt-0.5 font-mono text-base font-bold text-[#FAF3DD]">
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
          <span class="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7C59]">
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
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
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
          <span class="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7C59]">
            Ekosistem Multi-Peran
          </span>
          <h2 class="mt-1 text-2xl font-extrabold text-[var(--jk-ink)] sm:text-3xl">
            Dirancang untuk setiap peran di rantai <em class="font-editorial-italic text-[#4A7C59]">sirkular</em>
          </h2>
        </div>
        <router-link
          to="/katalog"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A7C59] hover:underline"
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
              <span class="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4A7C59]">
                {{ role.tag }}
              </span>
              <AppIcon :name="role.appIcon" :size="28" />
            </div>
            <h3 class="mt-2 text-base font-extrabold text-[var(--jk-ink)]">{{ role.title }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-[var(--jk-ink-2)]">{{ role.desc }}</p>
          </div>

          <div class="relative z-10 mt-4 overflow-hidden rounded-2xl border border-[var(--jk-line)] bg-[#FAF3DD]">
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
        <span class="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7C59]">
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
            <span class="rounded-full bg-[#C8D5B9]/65 px-3 py-0.5 text-[10px] font-bold text-[#1E3526]">
              {{ step.tag }}
            </span>
            <span class="font-display text-2xl font-extrabold italic text-[#68B0AB]">
              {{ step.n }}
            </span>
          </div>
          <h3 class="mt-3 text-base font-bold text-[var(--jk-ink)]">{{ step.title }}</h3>
          <p class="mt-1.5 text-xs leading-relaxed text-[var(--jk-ink-2)]">{{ step.body }}</p>
          <div class="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-[#4A7C59]">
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
      class="scroll-reveal wise-card-forest bento-organic flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-11"
    >
      <div class="relative z-10 max-w-xl">
        <span class="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8FC0A9]">
          Bergabung Dalam Gerakan Sirkular
        </span>
        <h2 class="mt-1.5 text-2xl font-extrabold text-[#FAF3DD] sm:text-3xl">
          Siap menyalurkan jelantah menjadi <em class="font-editorial-italic text-[#8FC0A9]">dampak nyata?</em>
        </h2>
        <p class="mt-1.5 text-sm text-[#C8D5B9]">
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
          class="inline-flex items-center gap-2 rounded-full border border-[#C8D5B9]/35 bg-white/10 px-6 py-3.5 text-sm font-bold text-[#FAF3DD] transition hover:bg-white/20"
        >
          Jelajahi Katalog UMKM
        </router-link>
      </div>
    </section>
  </div>
</template>

<style scoped>
.lp-hero {
  background:
    radial-gradient(90% 80% at 50% 0%, rgba(104, 176, 171, 0.28), transparent 62%),
    linear-gradient(165deg, #132c26 0%, #1c3d33 55%, #244b3c 100%);
  border: 1px solid rgba(143, 192, 169, 0.28);
  box-shadow: 0 32px 68px -28px rgba(11, 31, 28, 0.48);
}

.lp-hero-glow {
  position: absolute;
  top: -120px;
  left: 50%;
  width: 560px;
  height: 320px;
  transform: translateX(-50%);
  border-radius: 9999px;
  background: radial-gradient(circle, rgba(251, 191, 36, 0.16), rgba(104, 176, 171, 0.14) 55%, transparent 75%);
  filter: blur(36px);
  pointer-events: none;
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
  background: rgba(200, 213, 185, 0.28);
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
