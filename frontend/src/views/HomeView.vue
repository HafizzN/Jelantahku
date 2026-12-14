<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import AppIcon from "../components/AppIcon.vue";
import LiquidBioVessel from "../components/LiquidBioVessel.vue";
import { ArrowRight, LayoutDashboard, UsersRound } from "lucide-vue-next";

const auth = useAuthStore();
const metrics = ref<any>(null);
const simLiters = ref(35);
const presets = [10, 25, 50, 75, 100];

const simCash = computed(() => simLiters.value * 5500);
const simPoints = computed(() => simLiters.value * 10);
const simWater = computed(() => simLiters.value * 1000);
const simCo2 = computed(() => Number((simLiters.value * 2.52).toFixed(1)));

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

onMounted(async () => {
  try {
    metrics.value = await apiFetch("/dashboard");
  } catch {
    // ignore
  }
});
</script>

<template>
  <div class="space-y-14 py-2">
    <!-- EDITORIAL ASYMMETRIC HERO + LIVE LIQUID BIO-CHAMBER -->
    <section class="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
      <!-- Left Editorial Column (6 cols) -->
      <div class="animate-enter space-y-6 lg:col-span-6">
        <div
          class="inline-flex items-center gap-2.5 rounded-full border border-[#8FC0A9] bg-[#C8D5B9]/45 px-4 py-1.5 text-xs font-bold text-[#1E3526] shadow-2xs"
        >
          <span class="h-2 w-2 rounded-full bg-[#68B0AB] live-pulse-dot"></span>
          <span>Ekosistem Bio-Sirkular · Kota Padang</span>
        </div>

        <h1 class="text-4xl font-extrabold leading-[1.08] tracking-tight text-[#1E3526] sm:text-5xl lg:text-[3.45rem]">
          Ubah jelantah jadi
          <span class="relative inline-block">
            <em class="font-editorial-italic text-eco-gradient pr-1">energi bersih</em>
            <!-- Hand-crafted Botanical SVG Underline -->
            <svg
              viewBox="0 0 220 14"
              fill="none"
              class="pointer-events-none absolute -bottom-1.5 left-0 w-full"
              aria-hidden="true"
            >
              <path
                d="M3 10.5C56 3.5 148 2.5 217 9.5"
                stroke="#68B0AB"
                stroke-width="3.5"
                stroke-linecap="round"
              />
            </svg>
          </span>
          dan nilai ekonomi.
        </h1>

        <p class="max-w-lg text-base leading-relaxed text-[#3D5B47]">
          Platform daur ulang minyak jelantah generasi baru — penakaran liter presisi, buku besar transparan, serta konversi langsung ke saldo Rupiah, voucher UMKM, dan bahan bakar nabati.
        </p>

        <div class="flex flex-wrap items-center gap-x-3 gap-y-3 pt-2">
          <router-link
            v-magnetic
            :to="auth.isAuthenticated ? '/dashboard' : '/masuk'"
            class="btn-lime inline-flex items-center gap-2.5 px-7 py-3.5 text-sm"
          >
            <LayoutDashboard class="h-4 w-4" />
            {{ auth.isAuthenticated ? "Buka Ruang Kendali" : "Mulai Setor Jelantah" }}
            <ArrowRight class="h-4 w-4" />
          </router-link>

          <router-link
            v-magnetic="0.14"
            to="/katalog"
            class="rounded-full border border-[#8FC0A9] bg-white/75 px-6 py-3.5 text-sm font-bold text-[#1E3526] shadow-2xs transition hover:border-[#4A7C59] hover:bg-white"
          >
            Jelajahi Katalog UMKM
          </router-link>

          <router-link
            v-magnetic="0.14"
            to="/tim"
            class="inline-flex items-center gap-2 rounded-full px-2 py-3.5 text-sm font-bold text-[#1E3526] transition hover:text-[#4A7C59]"
          >
            <UsersRound class="h-4 w-4" />
            Profil Tim
          </router-link>
        </div>

        <!-- Mini Editorial Stat Strip -->
        <div class="grid max-w-lg grid-cols-3 gap-3 border-t border-[#C8D5B9] pt-5">
          <div>
            <div class="font-mono text-lg font-bold text-[#1E3526]">Rp 5.500</div>
            <div class="text-[11px] font-medium text-[#3D5B47]">Insentif / Liter</div>
          </div>
          <div>
            <div class="font-mono text-lg font-bold text-[#4A7C59]">1 : 1.000 L</div>
            <div class="text-[11px] font-medium text-[#3D5B47]">Proteksi Air Bersih</div>
          </div>
          <div>
            <div class="font-mono text-lg font-bold text-[#1E3526]">100%</div>
            <div class="text-[11px] font-medium text-[#3D5B47]">Ledger Terverifikasi</div>
          </div>
        </div>
      </div>

      <!-- Right Interactive Liquid Bio-Reactor Bento (6 cols) -->
      <div class="animate-enter stagger-2 space-y-4 lg:col-span-6">
        <!-- Interactive Sloshing Bio-Vessel Simulator Card -->
        <div
          v-spotlight="{ tilt: false }"
          class="wise-card-forest bento-organic p-6 sm:p-7"
        >
          <div class="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#C8D5B9]/20 pb-4">
            <div class="flex items-center gap-3">
              <!-- Bespoke Golden Oil Droplet Reactor Icon -->
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FEF08A] via-[#FBBF24] to-[#D97706] shadow-md ring-2 ring-[#FDE68A]/45">
                <svg viewBox="0 0 24 24" class="h-5 w-5 fill-[#1E3526]" aria-hidden="true">
                  <path d="M12 2.5C12 2.5 5.5 10.2 5.5 15C5.5 18.59 8.41 21.5 12 21.5C15.59 21.5 18.5 18.59 18.5 15C18.5 10.2 12 2.5 12 2.5ZM10.2 16.8C9.2 15.8 9 14.1 9.6 12.7C9.8 14.2 10.7 15.4 12.1 16C11.4 16.7 10.7 17.1 10.2 16.8Z" />
                </svg>
              </div>
              <div>
                <span class="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#FDE68A]">
                  Simulator Minyak Jelantah
                </span>
                <h2 class="mt-0.5 text-xl font-extrabold text-[#FAF3DD]">
                  Simulasi Konversi <em class="font-editorial-italic text-[#FBBF24]">Volumetrik</em>
                </h2>
              </div>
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

          <!-- Bio-Vessel + Controls Split -->
          <div class="relative z-10 mt-5 flex flex-col items-center gap-6 sm:flex-row">
            <!-- Rare Live Sloshing Dual-Wave Golden Oil Tank -->
            <LiquidBioVessel :liters="simLiters" :max-liters="100" label="Minyak Jelantah" />

            <div class="flex-1 w-full space-y-4">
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
                <div class="rounded-2xl border border-[#FDE68A]/25 bg-white/10 p-3 backdrop-blur-xs">
                  <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Nilai Rupiah</div>
                  <div class="mt-0.5 font-mono text-base font-bold text-[#FDE047]">
                    <AnimatedNumber :value="simCash" prefix="Rp " />
                  </div>
                </div>
                <div class="rounded-2xl border border-[#8FC0A9]/25 bg-white/10 p-3 backdrop-blur-xs">
                  <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Green Points</div>
                  <div class="mt-0.5 font-mono text-base font-bold text-[#FAF3DD]">
                    <AnimatedNumber :value="simPoints" suffix=" pts" />
                  </div>
                </div>
                <div class="rounded-2xl border border-[#8FC0A9]/25 bg-white/10 p-3 backdrop-blur-xs">
                  <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Air Diselamatkan</div>
                  <div class="mt-0.5 font-mono text-base font-bold text-[#68B0AB]">
                    <AnimatedNumber :value="simWater" suffix=" L" />
                  </div>
                </div>
                <div class="rounded-2xl border border-[#8FC0A9]/25 bg-white/10 p-3 backdrop-blur-xs">
                  <div class="text-[10px] font-semibold uppercase tracking-wider text-[#C8D5B9]">Reduksi CO₂e</div>
                  <div class="mt-0.5 font-mono text-base font-bold text-[#FAF3DD]">
                    <AnimatedNumber :value="simCo2" :decimals="1" suffix=" kg" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Compact Visual Photo Strip with 3D Spotlight -->
        <div
          v-spotlight
          class="wise-card group relative flex items-center gap-4 overflow-hidden rounded-[26px] p-3"
        >
          <img
            src="/images/hero-jelantah.jpg"
            alt="Penjemputan minyak jelantah JelantahKu"
            class="h-20 w-28 shrink-0 rounded-2xl object-cover transition-transform duration-700 group-hover:scale-105 sm:w-36"
          />
          <div class="relative z-10 pr-2">
            <span class="rounded-full bg-[#C8D5B9]/65 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#1E3526]">
              TRACEABLE SUPPLY CHAIN
            </span>
            <p class="mt-1.5 text-xs font-semibold leading-relaxed text-[#1E3526]">
              Dijemput langsung oleh armada terverifikasi dari rumah tangga &amp; dapur kuliner Kota Padang.
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- LIVE PILOT TELEMETRY BENTO -->
    <section
      v-if="metrics"
      class="animate-enter stagger-2 rounded-[36px] border border-[#8FC0A9]/70 bg-gradient-to-br from-[#C8D5B9]/55 via-[#FAF3DD]/80 to-[#8FC0A9]/35 p-6 shadow-[0_18px_40px_-18px_rgba(30,53,38,0.16)] backdrop-blur-md sm:p-8"
    >
      <div class="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#1E3526]">
          <AppIcon name="environment" :size="22" />
          <span>Telemetri Dampak Live · Kota Padang</span>
        </div>
        <router-link
          to="/leaderboard"
          class="inline-flex items-center gap-1 rounded-full border border-[#4A7C59]/35 bg-white/75 px-3.5 py-1 text-xs font-bold text-[#1E3526] transition hover:bg-[#4A7C59] hover:text-[#FAF3DD]"
        >
          Papan Peringkat →
        </router-link>
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div v-spotlight class="wise-card flex items-center gap-3.5 rounded-[24px] p-5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#C8D5B9]/50">
            <AppIcon name="donation" :size="32" />
          </div>
          <div class="relative z-10">
            <div class="text-xs font-semibold text-[#3D5B47]">Jelantah Terkumpul</div>
            <div class="mt-0.5 font-mono text-2xl font-extrabold text-[#1E3526]">
              <AnimatedNumber :value="Number(metrics.collected?.total_credited_l || 0)" :decimals="1" suffix=" L" />
            </div>
          </div>
        </div>

        <div v-spotlight class="wise-card flex items-center gap-3.5 rounded-[24px] p-5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8FC0A9]/35">
            <AppIcon name="water" :size="32" />
          </div>
          <div class="relative z-10">
            <div class="text-xs font-semibold text-[#3D5B47]">Air Terlindungi</div>
            <div class="mt-0.5 font-mono text-2xl font-extrabold text-[#4A7C59]">
              <AnimatedNumber :value="Number(metrics.impact?.water?.value_l || 0)" suffix=" L" />
            </div>
          </div>
        </div>

        <div v-spotlight class="wise-card flex items-center gap-3.5 rounded-[24px] p-5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#68B0AB]/25">
            <AppIcon name="economy" :size="32" />
          </div>
          <div class="relative z-10">
            <div class="text-xs font-semibold text-[#3D5B47]">Insentif Rupiah</div>
            <div class="mt-0.5 font-mono text-2xl font-extrabold text-[#1E3526]">
              <AnimatedNumber :value="Number(metrics.unit_economics?.donor_cash_obligation_idr || 0)" prefix="Rp " />
            </div>
          </div>
        </div>

        <div v-spotlight class="wise-card flex items-center gap-3.5 rounded-[24px] p-5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#C8D5B9]/55">
            <AppIcon name="gift" :size="32" />
          </div>
          <div class="relative z-10">
            <div class="text-xs font-semibold text-[#3D5B47]">Green Points</div>
            <div class="mt-0.5 font-mono text-2xl font-extrabold text-[#4A7C59]">
              <AnimatedNumber :value="Number(metrics.points_and_vouchers?.points_issued || 0)" suffix=" pts" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4-STEP EDITORIAL ARCHITECTURE -->
    <section class="space-y-7">
      <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <span class="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#4A7C59]">
            Arsitektur Sirkular
          </span>
          <h2 class="mt-1 text-3xl font-extrabold text-[#1E3526] sm:text-4xl">
            Empat tahapan <em class="font-editorial-italic text-[#4A7C59]">transparan</em> dari hulu ke hilir
          </h2>
        </div>
      </div>

      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <article
          v-for="(step, idx) in steps"
          :key="step.n"
          v-spotlight
          class="wise-card bento-organic animate-enter group flex flex-col justify-between p-5"
          :class="`stagger-${idx + 1}`"
        >
          <div class="relative z-10">
            <div class="mb-3 flex items-center justify-between">
              <span class="rounded-full bg-[#C8D5B9]/65 px-3 py-0.5 text-[10px] font-bold text-[#1E3526]">
                {{ step.tag }}
              </span>
              <span class="font-display text-2xl font-extrabold italic text-[#68B0AB]">
                {{ step.n }}
              </span>
            </div>

            <div class="overflow-hidden rounded-2xl border border-[#C8D5B9]/70 bg-[#FAF3DD]">
              <img
                :src="step.img"
                :alt="step.title"
                class="h-36 w-full object-cover transition-transform duration-700 group-hover:scale-108"
              />
            </div>

            <h3 class="mt-4 text-base font-bold text-[#1E3526]">{{ step.title }}</h3>
            <p class="mt-1.5 text-xs leading-relaxed text-[#3D5B47]">{{ step.body }}</p>
          </div>
        </article>
      </div>
    </section>

    <!-- BOTANICAL FINAL CTA (hanya untuk tamu) -->
    <section
      v-if="!auth.isAuthenticated"
      v-spotlight="{ tilt: false }"
      class="wise-card-forest bento-organic flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-11"
    >
      <div class="relative z-10 max-w-xl">
        <span class="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8FC0A9]">
          Bergabung Dalam Gerakan Sirkular
        </span>
        <h2 class="mt-1.5 text-2xl font-extrabold text-[#FAF3DD] sm:text-3xl">
          Siap menyalurkan jelantah menjadi <em class="font-editorial-italic text-[#8FC0A9]">dampak nyata?</em>
        </h2>
        <p class="mt-1.5 text-sm text-[#C8D5B9]">
          Buka akun gratis dan jadwalkan penjemputan pertama Anda dalam hitungan detik.
        </p>
      </div>
      <router-link
        v-magnetic
        to="/masuk"
        class="btn-lime relative z-10 shrink-0 inline-flex items-center gap-2 px-8 py-4 text-sm"
      >
        Masuk / Daftar Akun
        <ArrowRight class="h-4 w-4" />
      </router-link>
    </section>
  </div>
</template>

<style scoped>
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
  background: #FBBF24;
  border: 3px solid #FAF3DD;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
  transition: transform 0.18s ease, background-color 0.18s ease;
}

.bio-range::-webkit-slider-thumb:hover {
  transform: scale(1.16);
  background: #FDE047;
}

.bio-range::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  background: #FBBF24;
  border: 3px solid #FAF3DD;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
}
</style>
