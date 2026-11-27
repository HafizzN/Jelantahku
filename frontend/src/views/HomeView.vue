<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import { ArrowRight, Droplets, Leaf, LayoutDashboard } from "lucide-vue-next";

const auth = useAuthStore();
const metrics = ref<any>(null);
const simLiters = ref(10);

const simCash = computed(() => simLiters.value * 5500);
const simPoints = computed(() => simLiters.value * 10);
const simWater = computed(() => simLiters.value * 1000);
const simCo2 = computed(() => Number((simLiters.value * 2.52).toFixed(1)));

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

onMounted(async () => {
  try {
    metrics.value = await apiFetch("/dashboard");
  } catch {
    // ignore
  }
});
</script>

<template>
  <div class="mx-auto max-w-[1280px] space-y-16 px-6 py-10 md:px-10 md:py-14">
    <!-- HERO -->
    <section class="grid items-center gap-12 lg:grid-cols-[1.08fr_1fr] lg:gap-16">
      <div class="animate-enter space-y-7">
        <p class="inline-block rounded-full bg-[#def7cd] px-5 py-2 text-sm font-bold text-[#123802]">
          Ekonomi sirkular minyak jelantah · Insentif ganda
        </p>

        <h1 class="text-4xl font-extrabold leading-[1.14] tracking-tight text-[#0e0f0c] sm:text-5xl">
          Setor minyak jelantah, dapat
          <span class="text-[#207505]">rupiah & Green Points</span>
          sekaligus jaga lingkungan.
        </h1>

        <p class="max-w-xl text-base leading-relaxed text-[#454745]">
          Dari dapur rumah tangga dan UMKM kuliner hingga fasilitas pengolahan biofuel — terukur dalam liter, transparan di buku besar, dan dilengkapi <strong>Dashboard Penggunaan Interaktif</strong> untuk seluruh 9 peran.
        </p>

        <div class="flex flex-wrap items-center gap-3.5">
          <router-link
            :to="auth.isAuthenticated ? '/dashboard' : '/masuk'"
            class="btn-lime inline-flex items-center gap-2 px-7 py-3.5 text-sm shadow-sm"
          >
            <LayoutDashboard class="h-4 w-4" />
            {{ auth.isAuthenticated ? "Buka Dashboard Role Saya" : "Masuk & Coba 9 Role Dashboard" }}
            <ArrowRight class="h-4 w-4" />
          </router-link>

          <router-link
            to="/katalog"
            class="rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-[#0e0f0c] transition hover:bg-[#def7cd]"
          >
            Lihat Katalog Promo
          </router-link>
        </div>
      </div>

      <!-- Hero Visual + Interactive Simulator -->
      <div class="animate-enter stagger-2 space-y-5">
        <div class="overflow-hidden rounded-[36px] border border-slate-200/80 bg-white p-2 shadow-lg">
          <img
            src="/images/hero-jelantah.jpg"
            alt="Penjemputan minyak jelantah JelantahKu"
            class="h-60 w-full rounded-[28px] object-cover sm:h-68"
          />
        </div>

        <div class="wise-card-forest rounded-[32px] p-6">
          <div class="flex items-center justify-between gap-3">
            <div>
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#82eb34]">
                Simulator Sirkular Instan
              </span>
              <h2 class="mt-0.5 text-lg font-extrabold text-white">Hitung Insentif & Dampak Anda</h2>
            </div>
            <div class="animate-float flex h-11 w-11 items-center justify-center rounded-2xl bg-[#82eb34] text-[#123802]">
              <Droplets class="h-5 w-5" />
            </div>
          </div>

          <div class="mt-4">
            <div class="flex items-center justify-between text-xs font-semibold text-[#def7cd]">
              <span>Estimasi Volume Setoran</span>
              <span class="font-mono text-base font-extrabold text-[#82eb34]">{{ simLiters }} Liter</span>
            </div>
            <input
              v-model.number="simLiters"
              type="range"
              min="2"
              max="100"
              class="mt-2.5 w-full accent-[#82eb34] cursor-pointer"
            />
          </div>

          <div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div class="rounded-2xl bg-white/10 p-3">
              <div class="text-[10px] text-[#def7cd]">Rupiah</div>
              <div class="mt-0.5 text-sm font-extrabold text-[#82eb34]">
                <AnimatedNumber :value="simCash" prefix="Rp " />
              </div>
            </div>
            <div class="rounded-2xl bg-white/10 p-3">
              <div class="text-[10px] text-[#def7cd]">Green Points</div>
              <div class="mt-0.5 text-sm font-extrabold text-white">
                <AnimatedNumber :value="simPoints" suffix=" pts" />
              </div>
            </div>
            <div class="rounded-2xl bg-white/10 p-3">
              <div class="text-[10px] text-[#def7cd]">Air Terlindungi</div>
              <div class="mt-0.5 text-sm font-extrabold text-[#def7cd]">
                <AnimatedNumber :value="simWater" suffix=" L" />
              </div>
            </div>
            <div class="rounded-2xl bg-white/10 p-3">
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
    <section v-if="metrics" class="animate-enter stagger-2 rounded-[36px] bg-[#def7cd] p-6 sm:p-8">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#123802]">
          <Leaf class="h-4 w-4" />
          Dampak Pilot Kota Padang (Live PostgreSQL)
        </div>
        <span class="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#123802]">
          Vue 3 + Express 5 + Neon
        </span>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="wise-card wise-card-hover rounded-3xl p-5">
          <div class="text-xs font-semibold text-slate-500">Total Jelantah Terkumpul</div>
          <div class="mt-1.5 text-2xl font-extrabold text-[#123802]">
            <AnimatedNumber :value="Number(metrics.collected?.total_credited_l || 0)" :decimals="1" suffix=" L" />
          </div>
        </div>
        <div class="wise-card wise-card-hover rounded-3xl p-5">
          <div class="text-xs font-semibold text-slate-500">Air Bersih Terselamatkan</div>
          <div class="mt-1.5 text-2xl font-extrabold text-[#123802]">
            <AnimatedNumber :value="Number(metrics.impact?.water?.value_l || 0)" suffix=" L" />
          </div>
        </div>
        <div class="wise-card wise-card-hover rounded-3xl p-5">
          <div class="text-xs font-semibold text-slate-500">Total Insentif Rupiah</div>
          <div class="mt-1.5 text-2xl font-extrabold text-[#207505]">
            <AnimatedNumber :value="Number(metrics.unit_economics?.donor_cash_obligation_idr || 0)" prefix="Rp " />
          </div>
        </div>
        <div class="wise-card wise-card-hover rounded-3xl p-5">
          <div class="text-xs font-semibold text-slate-500">Green Points Diterbitkan</div>
          <div class="mt-1.5 text-2xl font-extrabold text-[#123802]">
            <AnimatedNumber :value="Number(metrics.points_and_vouchers?.points_issued || 0)" suffix=" pts" />
          </div>
        </div>
      </div>
    </section>

    <!-- 4 CARA KERJA -->
    <section class="space-y-6">
      <div>
        <span class="inline-block rounded-full bg-[#def7cd] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#123802]">
          Alur Sirkular JelantahKu
        </span>
        <h2 class="mt-2 text-2xl font-extrabold text-[#0e0f0c] sm:text-3xl">
          Empat langkah transparan dari dapur hingga biofuel
        </h2>
      </div>

      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="(step, idx) in steps"
          :key="step.n"
          class="wise-card wise-card-hover animate-enter group overflow-hidden rounded-[32px] p-4"
          :class="`stagger-${idx + 1}`"
        >
          <div class="overflow-hidden rounded-2xl bg-[#f4fcf0]">
            <img :src="step.img" :alt="step.title" class="h-40 w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          </div>
          <div class="p-2 pt-4">
            <span class="inline-block rounded-full bg-[#82eb34] px-2.5 py-0.5 text-[11px] font-extrabold text-[#123802]">
              {{ step.n }}
            </span>
            <h3 class="mt-2.5 text-base font-extrabold text-[#0e0f0c]">{{ step.title }}</h3>
            <p class="mt-1.5 text-xs leading-relaxed text-[#454745]">{{ step.body }}</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
