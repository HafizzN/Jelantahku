<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import {
  ArrowRight,
  Droplets,
  Leaf,
  LayoutDashboard,
  Sparkles,
  ShieldCheck,
  Users,
  Truck,
  Store,
  Factory,
  Wallet,
  Award,
  Sliders,
} from "lucide-vue-next";

const auth = useAuthStore();
const metrics = ref<any>(null);
const simLiters = ref(12);

const simCash = computed(() => simLiters.value * 5500);
const simPoints = computed(() => simLiters.value * 10);
const simWater = computed(() => simLiters.value * 1000);
const simCo2 = computed(() => Number((simLiters.value * 2.52).toFixed(1)));

const marqueeItems = [
  "♻️ 1 Liter Jelantah = 1.000 Liter Air Bersih Terlindungi",
  "🪙 Insentif Ganda: Saldo Rupiah + Green Points Instan",
  "📏 Pengukuran Volumetrik Akurat dalam Liter",
  "🏪 Tukar Poin Jadi Voucher QR di Merchant UMKM",
  "⛽ Terlacak Penuh Hingga Fasilitas Biofuel",
  "🛡️ Keamanan HS256 JWT + Neon PostgreSQL",
];

const steps = [
  {
    n: "01",
    img: "/images/step-pickup.svg",
    title: "Cek wilayah dan pesan slot",
    body: "Lihat tarif rupiah dan poin per liter, syarat wadah, serta slot yang masih tersedia sebelum meminta penjemputan.",
  },
  {
    n: "02",
    img: "/images/step-wallet.jpg",
    title: "Petugas ukur, dompet langsung terisi",
    body: "Minyak diukur langsung dalam wadah bertanda liter. Setelah Anda setujui, saldo rupiah dan Green Points masuk otomatis.",
  },
  {
    n: "03",
    img: "/images/step-merchant.svg",
    title: "Belanjakan poin di merchant UMKM",
    body: "Tukar Green Points menjadi voucher QR bertanda tangan untuk dibelanjakan langsung di toko sembako dan kedai UMKM mitra.",
  },
  {
    n: "04",
    img: "/images/step-biofuel.jpg",
    title: "Terkirim ke fasilitas biofuel",
    body: "Setiap setoran dialokasikan ke batch pengiriman hingga dikonfirmasi fasilitas pengolah sehingga dampak lingkungan terukur akurat.",
  },
];

const roleCards = [
  { label: "Rumah Tangga", desc: "Pantau liter, saldo, poin & dampak air", icon: Droplets },
  { label: "UMKM Kuliner", desc: "Kelola staf dapur, dompet usaha & Green Badge", icon: Store },
  { label: "Petugas Lapangan", desc: "Rute jemput & ukur volumetrik lapangan", icon: Truck },
  { label: "Merchant UMKM", desc: "Validasi QR voucher & settlement dana", icon: Sparkles },
  { label: "Fasilitas Biofuel", desc: "Terima batch UCO & konversi biodiesel", icon: Factory },
  { label: "Operasional & Keuangan", desc: "Kontrol zona, payout & audit LCA", icon: Sliders },
];

onMounted(async () => {
  try {
    metrics.value = await apiFetch("/dashboard");
  } catch {
    // ignore
  }
});
</script>

<template>
  <div class="space-y-16 pb-12">
    <!-- Infinite Smooth Eco Marquee Strip -->
    <div class="overflow-hidden border-b border-[#123802]/10 bg-[#123802] py-2.5 text-xs font-bold text-[#def7cd]">
      <div class="marquee-track flex items-center gap-10">
        <span v-for="(item, idx) in [...marqueeItems, ...marqueeItems]" :key="idx" class="flex items-center gap-3 whitespace-nowrap">
          <span class="h-1.5 w-1.5 rounded-full bg-[#82eb34]"></span>
          {{ item }}
        </span>
      </div>
    </div>

    <div class="mx-auto max-w-[1280px] space-y-20 px-6 md:px-10">
      <!-- HERO -->
      <section class="grid items-center gap-12 lg:grid-cols-[1.08fr_1fr] lg:gap-16">
        <div class="animate-enter space-y-7">
          <div class="inline-flex items-center gap-2 rounded-full bg-[#def7cd] px-5 py-2 text-sm font-extrabold text-[#123802] shadow-xs">
            <span class="h-2 w-2 rounded-full bg-[#207505] live-pulse-dot"></span>
            Ekonomi sirkular minyak jelantah · Insentif ganda
          </div>

          <h1 class="text-4xl font-extrabold leading-[1.12] tracking-tight text-[#0e0f0c] sm:text-5xl lg:text-[3.35rem]">
            Setor minyak jelantah, dapat
            <span class="text-eco-gradient">rupiah & Green Points</span>
            sekaligus jaga bumi.
          </h1>

          <p class="max-w-xl text-base leading-relaxed text-[#454745]">
            Dari dapur rumah tangga dan UMKM kuliner hingga fasilitas pengolahan biofuel — terukur dalam liter, transparan di buku besar, dan dilengkapi <strong class="text-[#123802]">Dashboard Penggunaan Interaktif</strong> untuk seluruh 9 peran serta asisten <strong class="text-[#123802]">JelaBot AI</strong>.
          </p>

          <div class="flex flex-wrap items-center gap-3.5">
            <router-link
              :to="auth.isAuthenticated ? '/dashboard' : '/masuk'"
              class="btn-lime inline-flex items-center gap-2.5 px-7 py-4 text-sm shadow-md"
            >
              <LayoutDashboard class="h-4 w-4" />
              {{ auth.isAuthenticated ? "Buka Dashboard Role Saya" : "Masuk & Coba 9 Role Dashboard" }}
              <ArrowRight class="h-4 w-4" />
            </router-link>

            <router-link
              to="/katalog"
              class="rounded-full border border-slate-300 bg-white px-6 py-4 text-sm font-bold text-[#0e0f0c] transition-all hover:-translate-y-0.5 hover:border-[#82eb34] hover:bg-[#def7cd]"
            >
              Lihat Katalog Promo
            </router-link>
          </div>

          <!-- Trust Pills -->
          <div class="flex flex-wrap items-center gap-4 pt-2 text-xs font-semibold text-slate-600">
            <span class="inline-flex items-center gap-1.5"><ShieldCheck class="h-4 w-4 text-[#207505]" /> HS256 JWT Aman</span>
            <span class="inline-flex items-center gap-1.5"><Users class="h-4 w-4 text-[#207505]" /> 9 Dashboard Role</span>
            <span class="inline-flex items-center gap-1.5"><Award class="h-4 w-4 text-[#207505]" /> Green Badge Publik</span>
          </div>
        </div>

        <!-- Hero Visual + Floating Badges + Interactive Simulator -->
        <div class="animate-enter stagger-2 space-y-5">
          <div class="group relative overflow-hidden rounded-[36px] border border-slate-200/80 bg-white p-2.5 shadow-xl">
            <img
              src="/images/hero-jelantah.jpg"
              alt="Penjemputan minyak jelantah JelantahKu"
              class="h-64 w-full rounded-[28px] object-cover transition-transform duration-700 group-hover:scale-105 sm:h-72"
            />
            <!-- Floating Animated Badge Top-Left -->
            <div class="animate-float absolute top-6 left-6 flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur">
              <div class="flex h-8 w-8 items-center justify-center rounded-xl bg-[#82eb34] text-[#123802]">
                <Wallet class="h-4 w-4" />
              </div>
              <div>
                <div class="text-[10px] font-bold uppercase text-slate-400">Insentif Langsung</div>
                <div class="text-xs font-extrabold text-[#123802]">Rp 5.500 + 10 pts / L</div>
              </div>
            </div>
            <!-- Floating Badge Bottom-Right -->
            <div class="absolute right-6 bottom-6 rounded-full bg-[#123802]/95 px-4 py-1.5 text-[11px] font-extrabold text-[#82eb34] shadow-lg backdrop-blur">
              ● 100% Traceable Biofuel
            </div>
          </div>

          <div class="wise-card-forest rounded-[32px] p-6 overflow-hidden">
            <div class="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-[#82eb34]/20 blur-3xl"></div>
            <div class="relative flex items-center justify-between gap-3">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-[#82eb34]">
                  Simulator Sirkular Instan
                </span>
                <h2 class="mt-0.5 text-lg font-extrabold text-white">Geser & Hitung Dampak Anda</h2>
              </div>
              <div class="animate-float flex h-11 w-11 items-center justify-center rounded-2xl bg-[#82eb34] text-[#123802] shadow-md">
                <Droplets class="h-5 w-5" />
              </div>
            </div>

            <div class="relative mt-4">
              <div class="flex items-center justify-between text-xs font-semibold text-[#def7cd]">
                <span>Estimasi Volume Setoran</span>
                <span class="font-mono text-lg font-extrabold text-[#82eb34]">{{ simLiters }} Liter</span>
              </div>
              <input
                v-model.number="simLiters"
                type="range"
                min="2"
                max="100"
                class="mt-2.5 w-full accent-[#82eb34] cursor-pointer"
              />
            </div>

            <div class="relative mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div class="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15">
                <div class="text-[10px] text-[#def7cd]">Rupiah</div>
                <div class="mt-0.5 text-sm font-extrabold text-[#82eb34]">
                  <AnimatedNumber :value="simCash" prefix="Rp " />
                </div>
              </div>
              <div class="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15">
                <div class="text-[10px] text-[#def7cd]">Green Points</div>
                <div class="mt-0.5 text-sm font-extrabold text-white">
                  <AnimatedNumber :value="simPoints" suffix=" pts" />
                </div>
              </div>
              <div class="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15">
                <div class="text-[10px] text-[#def7cd]">Air Terlindungi</div>
                <div class="mt-0.5 text-sm font-extrabold text-[#def7cd]">
                  <AnimatedNumber :value="simWater" suffix=" L" />
                </div>
              </div>
              <div class="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15">
                <div class="text-[10px] text-[#def7cd]">Reduksi CO₂e</div>
                <div class="mt-0.5 text-sm font-extrabold text-white">
                  <AnimatedNumber :value="simCo2" :decimals="1" suffix=" kg" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- LIVE IMPACT BAR -->
      <section v-if="metrics" class="animate-enter stagger-2 rounded-[40px] bg-gradient-to-br from-[#def7cd] to-[#eefbe5] p-6 sm:p-9 border border-[#82eb34]/35 shadow-sm">
        <div class="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#123802]">
            <Leaf class="h-4 w-4 text-[#207505]" />
            Dampak Pilot Kota Padang (Live PostgreSQL)
          </div>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-[11px] font-bold text-[#123802] shadow-xs">
            <span class="h-2 w-2 rounded-full bg-[#207505] live-pulse-dot"></span>
            Vue 3 + Express 5 + Neon
          </span>
        </div>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="wise-card wise-card-hover rounded-[28px] p-5">
            <div class="text-xs font-semibold text-slate-500">Total Jelantah Terkumpul</div>
            <div class="mt-1.5 text-3xl font-extrabold text-[#123802]">
              <AnimatedNumber :value="Number(metrics.collected?.total_credited_l || 0)" :decimals="1" suffix=" L" />
            </div>
          </div>
          <div class="wise-card wise-card-hover rounded-[28px] p-5">
            <div class="text-xs font-semibold text-slate-500">Air Bersih Terselamatkan</div>
            <div class="mt-1.5 text-3xl font-extrabold text-[#123802]">
              <AnimatedNumber :value="Number(metrics.impact?.water?.value_l || 0)" suffix=" L" />
            </div>
          </div>
          <div class="wise-card wise-card-hover rounded-[28px] p-5">
            <div class="text-xs font-semibold text-slate-500">Total Insentif Rupiah</div>
            <div class="mt-1.5 text-3xl font-extrabold text-[#207505]">
              <AnimatedNumber :value="Number(metrics.unit_economics?.donor_cash_obligation_idr || 0)" prefix="Rp " />
            </div>
          </div>
          <div class="wise-card wise-card-hover rounded-[28px] p-5">
            <div class="text-xs font-semibold text-slate-500">Green Points Diterbitkan</div>
            <div class="mt-1.5 text-3xl font-extrabold text-[#123802]">
              <AnimatedNumber :value="Number(metrics.points_and_vouchers?.points_issued || 0)" suffix=" pts" />
            </div>
          </div>
        </div>
      </section>

      <!-- 4 CARA KERJA -->
      <section class="space-y-7">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span class="inline-block rounded-full bg-[#def7cd] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#123802]">
              Alur Sirkular JelantahKu
            </span>
            <h2 class="mt-2.5 text-2xl font-extrabold text-[#0e0f0c] sm:text-3xl">
              Empat langkah transparan dari dapur hingga biofuel
            </h2>
          </div>
        </div>

        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div
            v-for="(step, idx) in steps"
            :key="step.n"
            class="wise-card wise-card-hover animate-enter group rounded-[32px] p-4"
            :class="`stagger-${idx + 1}`"
          >
            <div class="overflow-hidden rounded-2xl bg-[#f4fcf0]">
              <img :src="step.img" :alt="step.title" class="h-40 w-full object-cover transition-transform duration-700 group-hover:scale-108" />
            </div>
            <div class="p-2 pt-4">
              <span class="inline-block rounded-full bg-[#82eb34] px-3 py-0.5 text-[11px] font-extrabold text-[#123802]">
                {{ step.n }}
              </span>
              <h3 class="mt-2.5 text-base font-extrabold text-[#0e0f0c]">{{ step.title }}</h3>
              <p class="mt-1.5 text-xs leading-relaxed text-[#454745]">{{ step.body }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- EKOSISTEM 9 ROLE PREVIEW -->
      <section class="wise-card-forest rounded-[40px] p-7 sm:p-10 overflow-hidden">
        <div class="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span class="inline-block rounded-full bg-[#82eb34] px-4 py-1 text-xs font-extrabold text-[#123802]">
              Dashboard Khusus Setiap Peran
            </span>
            <h2 class="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
              Satu ekosistem terpadu, analitik real-time untuk semua peran
            </h2>
          </div>
          <router-link to="/masuk" class="btn-lime inline-flex items-center gap-2 px-6 py-3 text-xs">
            Jelajahi 9 Role Demo
            <ArrowRight class="h-4 w-4" />
          </router-link>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <router-link
            v-for="r in roleCards"
            :key="r.label"
            to="/masuk"
            class="group flex items-start gap-4 rounded-3xl border border-white/10 bg-white/8 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#82eb34]/60 hover:bg-white/14"
          >
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#82eb34] text-[#123802] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
              <component :is="r.icon" class="h-5 w-5" />
            </div>
            <div>
              <div class="text-sm font-extrabold text-white group-hover:text-[#82eb34] transition">{{ r.label }}</div>
              <p class="mt-1 text-xs text-[#def7cd]/80 leading-relaxed">{{ r.desc }}</p>
            </div>
          </router-link>
        </div>
      </section>
    </div>
  </div>
</template>
