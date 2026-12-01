<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import AppIcon from "../components/AppIcon.vue";
import { ArrowRight, LayoutDashboard } from "lucide-vue-next";

const auth = useAuthStore();
const metrics = ref<any>(null);
const simLiters = ref(12);

const simCash = computed(() => simLiters.value * 5500);
const simPoints = computed(() => simLiters.value * 10);
const simWater = computed(() => simLiters.value * 1000);
const simCo2 = computed(() => Number((simLiters.value * 2.52).toFixed(1)));

const steps = [
  {
    n: "01",
    img: "/images/step-pickup.svg",
    title: "Pesan slot jemput",
    body: "Pilih wilayah, cek tarif transparan per liter, dan kunci jadwal.",
  },
  {
    n: "02",
    img: "/images/step-wallet.jpg",
    title: "Ukur & langsung cair",
    body: "Petugas ukur volumetrik di lokasi — saldo & poin masuk otomatis.",
  },
  {
    n: "03",
    img: "/images/step-merchant.svg",
    title: "Tukar di UMKM mitra",
    body: "Belanjakan Green Points via voucher QR di merchant lokal.",
  },
  {
    n: "04",
    img: "/images/step-biofuel.jpg",
    title: "Olah jadi biofuel",
    body: "Setiap liter terlacak hingga fasilitas pengolah energi bersih.",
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
    <section class="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
      <div class="animate-enter space-y-6">
        <span class="inline-flex items-center gap-2 rounded-full bg-[#FEF3C7] px-4 py-1.5 text-xs font-extrabold text-[#133C2D]">
          <span class="h-2 w-2 rounded-full bg-[#E59A24] live-pulse-dot"></span>
          Ekonomi Sirkular Minyak Jelantah · Kota Padang
        </span>

        <h1 class="text-4xl font-extrabold leading-[1.12] tracking-tight text-[#133C2D] sm:text-5xl">
          Setor jelantah, dapat
          <span class="text-eco-gradient">rupiah & poin</span>
          sekaligus jaga bumi.
        </h1>

        <p class="max-w-lg text-base leading-relaxed text-[#374151]">
          Terukur akurat dalam liter, transparan di buku besar, dan terhubung dari dapur rumah tangga hingga fasilitas biofuel.
        </p>

        <div class="flex flex-wrap items-center gap-3 pt-1">
          <router-link
            :to="auth.isAuthenticated ? '/dashboard' : '/masuk'"
            class="btn-lime inline-flex items-center gap-2 px-7 py-3.5 text-sm shadow-md"
          >
            <LayoutDashboard class="h-4 w-4" />
            {{ auth.isAuthenticated ? "Buka Dashboard Saya" : "Mulai Setor Sekarang" }}
            <ArrowRight class="h-4 w-4" />
          </router-link>

          <router-link
            to="/katalog"
            class="rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-[#133C2D] transition hover:border-[#E59A24] hover:bg-[#FEF3C7]"
          >
            Katalog Promo
          </router-link>
        </div>
      </div>

      <!-- Hero Visual + Compact Simulator -->
      <div class="animate-enter stagger-2 space-y-4">
        <div class="group relative overflow-hidden rounded-[32px] border border-slate-200/80 bg-white p-2 shadow-lg">
          <img
            src="/images/hero-jelantah.jpg"
            alt="Penjemputan minyak jelantah JelantahKu"
            class="h-56 w-full rounded-[24px] object-cover transition-transform duration-700 group-hover:scale-105 sm:h-64"
          />
          <div class="animate-float absolute bottom-5 left-5 rounded-full bg-[#133C2D]/95 px-4 py-1.5 text-xs font-extrabold text-[#E59A24] shadow-lg">
            Rp 5.500 + 10 pts / Liter
          </div>
        </div>

        <div class="wise-card-forest rounded-[28px] p-5">
          <div class="flex items-center justify-between gap-3">
            <div>
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#E59A24]">Simulator Instan</span>
              <div class="font-mono text-lg font-extrabold text-white">{{ simLiters }} Liter Jelantah</div>
            </div>
            <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 shadow-xs">
              <AppIcon name="water" :size="28" />
            </div>
          </div>

          <input
            v-model.number="simLiters"
            type="range"
            min="2"
            max="100"
            class="mt-3 w-full accent-[#E59A24] cursor-pointer"
          />

          <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div class="rounded-2xl bg-white/10 p-2.5">
              <div class="text-[10px] text-[#FEF3C7]">Rupiah</div>
              <div class="text-sm font-extrabold text-[#E59A24]"><AnimatedNumber :value="simCash" prefix="Rp " /></div>
            </div>
            <div class="rounded-2xl bg-white/10 p-2.5">
              <div class="text-[10px] text-[#FEF3C7]">Poin</div>
              <div class="text-sm font-extrabold text-white"><AnimatedNumber :value="simPoints" suffix=" pts" /></div>
            </div>
            <div class="rounded-2xl bg-white/10 p-2.5">
              <div class="text-[10px] text-[#FEF3C7]">Air Aman</div>
              <div class="text-sm font-extrabold text-[#FEF3C7]"><AnimatedNumber :value="simWater" suffix=" L" /></div>
            </div>
            <div class="rounded-2xl bg-white/10 p-2.5">
              <div class="text-[10px] text-[#FEF3C7]">CO₂e</div>
              <div class="text-sm font-extrabold text-white"><AnimatedNumber :value="simCo2" :decimals="1" suffix=" kg" /></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- LIVE PILOT METRICS -->
    <section v-if="metrics" class="animate-enter stagger-2 rounded-[36px] border border-white/85 bg-[#FEF3C7]/72 backdrop-blur-md p-6 sm:p-8 shadow-[0_14px_36px_-14px_rgba(19,60,45,0.14)]">
      <div class="mb-4 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#133C2D]">
          <AppIcon name="environment" :size="20" />
          Dampak Live Kota Padang
        </div>
        <router-link to="/leaderboard" class="text-xs font-extrabold text-[#133C2D] hover:underline">
          Papan Peringkat →
        </router-link>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="wise-card wise-card-hover flex items-center gap-3.5 rounded-[24px] p-5">
          <AppIcon name="donation" :size="38" />
          <div>
            <div class="text-xs font-semibold text-slate-500">Jelantah Terkumpul</div>
            <div class="mt-0.5 text-2xl font-extrabold text-[#133C2D]">
              <AnimatedNumber :value="Number(metrics.collected?.total_credited_l || 0)" :decimals="1" suffix=" L" />
            </div>
          </div>
        </div>
        <div class="wise-card wise-card-hover flex items-center gap-3.5 rounded-[24px] p-5">
          <AppIcon name="water" :size="38" />
          <div>
            <div class="text-xs font-semibold text-slate-500">Air Terlindungi</div>
            <div class="mt-0.5 text-2xl font-extrabold text-[#133C2D]">
              <AnimatedNumber :value="Number(metrics.impact?.water?.value_l || 0)" suffix=" L" />
            </div>
          </div>
        </div>
        <div class="wise-card wise-card-hover flex items-center gap-3.5 rounded-[24px] p-5">
          <AppIcon name="economy" :size="38" />
          <div>
            <div class="text-xs font-semibold text-slate-500">Insentif Rupiah</div>
            <div class="mt-0.5 text-2xl font-extrabold text-[#E59A24]">
              <AnimatedNumber :value="Number(metrics.unit_economics?.donor_cash_obligation_idr || 0)" prefix="Rp " />
            </div>
          </div>
        </div>
        <div class="wise-card wise-card-hover flex items-center gap-3.5 rounded-[24px] p-5">
          <AppIcon name="gift" :size="38" />
          <div>
            <div class="text-xs font-semibold text-slate-500">Green Points</div>
            <div class="mt-0.5 text-2xl font-extrabold text-[#133C2D]">
              <AnimatedNumber :value="Number(metrics.points_and_vouchers?.points_issued || 0)" suffix=" pts" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4 LANGKAH RINGKAS -->
    <section class="space-y-6">
      <h2 class="text-2xl font-extrabold text-[#133C2D] sm:text-3xl">
        Cara kerja dalam 4 langkah sederhana
      </h2>

      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="(step, idx) in steps"
          :key="step.n"
          class="wise-card wise-card-hover animate-enter group rounded-[28px] p-4"
          :class="`stagger-${idx + 1}`"
        >
          <div class="overflow-hidden rounded-2xl bg-[#FAF9F6]">
            <img :src="step.img" :alt="step.title" class="h-36 w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          </div>
          <div class="px-1 pt-3.5">
            <span class="inline-block rounded-full bg-[#E59A24] px-2.5 py-0.5 text-[10px] font-extrabold text-[#133C2D]">
              {{ step.n }}
            </span>
            <h3 class="mt-2 text-sm font-extrabold text-[#133C2D]">{{ step.title }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-[#374151]">{{ step.body }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- CLEAN FINAL CTA -->
    <section class="wise-card-forest flex flex-col items-start justify-between gap-6 rounded-[36px] p-7 sm:flex-row sm:items-center sm:p-10">
      <div>
        <h2 class="text-2xl font-extrabold text-white">Siap mulai berkontribusi?</h2>
        <p class="mt-1 text-sm text-[#FEF3C7]/85">
          Daftar gratis dan jadwalkan penjemputan minyak jelantah pertama Anda hari ini.
        </p>
      </div>
      <router-link to="/masuk" class="btn-lime shrink-0 inline-flex items-center gap-2 px-7 py-3.5 text-sm">
        Masuk / Daftar
        <ArrowRight class="h-4 w-4" />
      </router-link>
    </section>
  </div>
</template>
