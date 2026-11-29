<script setup lang="ts">
import { computed, ref } from "vue";
import AnimatedNumber from "./AnimatedNumber.vue";

const props = withDefaults(
  defineProps<{
    cashPerLiter?: number;
    pointsPerLiter?: number;
    waterPerLiter?: number;
    co2PerLiter?: number;
    initialLiters?: number;
  }>(),
  {
    cashPerLiter: 5000,
    pointsPerLiter: 10,
    waterPerLiter: 1000,
    co2PerLiter: 2.847,
    initialLiters: 19,
  }
);

const liters = ref(props.initialLiters);
const expanded = ref(true);
const presets = [2, 3, 5, 10, 15, 20];
const minL = 1;
const maxL = 30;

const points = computed(() => Math.floor(liters.value * props.pointsPerLiter));
const cash = computed(() => Math.round(liters.value * props.cashPerLiter));
const water = computed(() => Math.round(liters.value * props.waterPerLiter));
const co2 = computed(() => Number((liters.value * props.co2PerLiter).toFixed(1)));

const sliderPct = computed(() => ((liters.value - minL) / (maxL - minL)) * 100);
</script>

<template>
  <section
    class="animate-enter rounded-[28px] border border-[#82eb34]/65 bg-gradient-to-br from-white via-[#f9fef6] to-[#eefbe5] p-5 shadow-[0_6px_28px_rgba(18,56,2,0.06)] sm:p-7"
  >
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3.5">
        <div
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#82eb34] text-sm font-black text-[#123802] shadow-xs"
        >
          Vue
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#123802]">
              Simulator Reaktif
            </span>
            <span class="rounded-full bg-[#def7cd] px-2.5 py-0.5 text-[10px] font-bold text-[#123802]">
              Vue 3 Engine
            </span>
          </div>
          <h2 class="mt-0.5 text-lg font-extrabold tracking-tight text-[#0e0f0c] sm:text-xl">
            Simulasi Minyak Jelantah → Poin Voucher &amp; Dampak
          </h2>
        </div>
      </div>

      <button
        type="button"
        @click="expanded = !expanded"
        class="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-[#82eb34] hover:bg-[#f4fcf0] hover:text-[#123802] cursor-pointer"
      >
        {{ expanded ? "Sembunyikan ▲" : "Tampilkan ▼" }}
      </button>
    </div>

    <!-- Collapsible Body -->
    <transition name="page">
      <div v-if="expanded" class="mt-6 space-y-5">
        <!-- Label + Presets + Active Pill -->
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="space-y-2.5">
            <div class="text-xs font-bold text-slate-700">Pilih Jumlah Minyak Jelantah Disetor:</div>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-for="p in presets"
                :key="p"
                type="button"
                @click="liters = p"
                class="rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer active:scale-95"
                :class="
                  liters === p
                    ? 'border-[#123802] bg-[#123802] text-[#82eb34] shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#82eb34] hover:bg-[#f4fcf0]'
                "
              >
                {{ p }} Liter
              </button>
            </div>
          </div>

          <span
            class="rounded-full bg-[#123802] px-4 py-1.5 text-xs font-extrabold text-[#82eb34] shadow-xs tabular-nums"
          >
            {{ liters }} Liter Minyak
          </span>
        </div>

        <!-- Custom Forest-Green Range Slider -->
        <div class="relative py-2">
          <input
            v-model.number="liters"
            type="range"
            :min="minL"
            :max="maxL"
            step="1"
            aria-label="Jumlah liter minyak jelantah"
            class="sim-slider w-full cursor-pointer"
            :style="{
              background: `linear-gradient(to right, #123802 0%, #123802 ${sliderPct}%, #e2e8f0 ${sliderPct}%, #e2e8f0 100%)`,
            }"
          />
        </div>

        <!-- 4 Metric Result Cards -->
        <div class="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <!-- 1. Poin Diperoleh -->
          <div class="rounded-2xl border border-[#82eb34]/55 bg-white p-4 shadow-2xs transition hover:-translate-y-0.5">
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Poin Diperoleh
            </div>
            <div class="mt-1.5 flex items-baseline gap-1.5">
              <span class="text-2xl font-extrabold text-[#123802]">
                +<AnimatedNumber :value="points" :duration="400" />
              </span>
              <span class="text-xs font-bold text-slate-500">Poin</span>
            </div>
            <div class="mt-1 text-[11px] text-slate-400">
              {{ pointsPerLiter }} Green Points / Liter
            </div>
          </div>

          <!-- 2. Nilai Tunai Saldo -->
          <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:-translate-y-0.5">
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Nilai Tunai Saldo
            </div>
            <div class="mt-1.5 text-2xl font-extrabold text-[#15803d]">
              <AnimatedNumber :value="cash" prefix="Rp" :duration="400" />
            </div>
            <div class="mt-1 text-[11px] text-slate-400">
              Rp{{ cashPerLiter.toLocaleString("id-ID") }} / Liter
            </div>
          </div>

          <!-- 3. Air Tanah Terlindungi -->
          <div class="rounded-2xl border border-sky-200 bg-[#f0f9ff] p-4 shadow-2xs transition hover:-translate-y-0.5">
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-sky-700">
              Air Tanah Terlindungi
            </div>
            <div class="mt-1.5 text-2xl font-extrabold text-[#0c4a6e]">
              <AnimatedNumber :value="water" suffix=" L" :duration="400" />
            </div>
            <div class="mt-1 text-[11px] text-sky-600/80">
              Cegah pencemaran tanah
            </div>
          </div>

          <!-- 4. Reduksi Karbon -->
          <div class="rounded-2xl border border-[#bbf7d0] bg-[#eefbe5] p-4 shadow-2xs transition hover:-translate-y-0.5">
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#207505]">
              Reduksi Karbon
            </div>
            <div class="mt-1.5 text-2xl font-extrabold text-[#123802]">
              <AnimatedNumber :value="co2" :decimals="1" suffix=" kg" :duration="400" />
            </div>
            <div class="mt-1 text-[11px] text-[#27590a]/80">
              CO₂e bahan bakar biofuel
            </div>
          </div>
        </div>
      </div>
    </transition>
  </section>
</template>

<style scoped>
.sim-slider {
  -webkit-appearance: none;
  appearance: none;
  height: 6px;
  border-radius: 9999px;
  outline: none;
}

.sim-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  background: #475569;
  border: 3px solid #ffffff;
  box-shadow: 0 2px 8px rgba(18, 56, 2, 0.35);
  transition: transform 0.15s ease, background-color 0.15s ease;
}

.sim-slider::-webkit-slider-thumb:hover {
  transform: scale(1.15);
  background: #123802;
}

.sim-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  background: #475569;
  border: 3px solid #ffffff;
  box-shadow: 0 2px 8px rgba(18, 56, 2, 0.35);
}
</style>
