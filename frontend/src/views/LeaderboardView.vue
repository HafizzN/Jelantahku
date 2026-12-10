<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import AppIcon from "../components/AppIcon.vue";
import { RefreshCw } from "lucide-vue-next";

const items = ref<any[]>([]);
const filter = ref<"all" | "household" | "culinary">("all");
const loading = ref(true);

const filtered = computed(() => {
  if (filter.value === "all") return items.value;
  return items.value.filter((i) => i.kind === filter.value);
});

const top3 = computed(() => filtered.value.slice(0, 3));
const maxLiters = computed(() => Math.max(...filtered.value.map((i) => Number(i.total_l || 0)), 1));

async function loadLeaderboard() {
  loading.value = true;
  try {
    const res = await apiFetch("/leaderboard");
    items.value = res.leaderboard || [];
  } finally {
    loading.value = false;
  }
}

onMounted(loadLeaderboard);
</script>

<template>
  <div class="mx-auto max-w-[1280px] px-6 py-8 md:px-10">
    <!-- Hero Header -->
    <section class="wise-card-forest animate-enter rounded-[36px] p-6 sm:p-8">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-[#68B0AB] px-3.5 py-1 text-xs font-extrabold text-[#1E3526]">
            <AppIcon name="gift" :size="16" />
            Papan Peringkat Live
          </span>
          <h1 class="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
            Pahlawan Sirkular <span class="text-[#68B0AB]">Kota Padang</span>
          </h1>
          <p class="mt-1 max-w-2xl text-sm text-[#C8D5B9]/85">
            Apresiasi nyata bagi Rumah Tangga & UMKM Kuliner dengan kontribusi minyak jelantah tertinggi yang terverifikasi di buku besar.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="tab in [
              { key: 'all', label: 'Semua' },
              { key: 'household', label: 'Rumah Tangga' },
              { key: 'culinary', label: 'UMKM Kuliner' },
            ]"
            :key="tab.key"
            @click="filter = tab.key as any"
            class="rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer"
            :class="filter === tab.key ? 'bg-[#68B0AB] text-[#1E3526]' : 'bg-white/10 text-white hover:bg-white/20'"
          >
            {{ tab.label }}
          </button>
          <button
            @click="loadLeaderboard"
            class="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition cursor-pointer"
            title="Segarkan peringkat"
          >
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          </button>
        </div>
      </div>
    </section>

    <!-- Top 3 Animated Podium -->
    <section v-if="top3.length > 0" class="mt-7 grid gap-5 md:grid-cols-3">
      <div
        v-for="(entry, idx) in top3"
        :key="entry.donor_id"
        v-spotlight
        class="wise-card bento-organic animate-enter p-6"
        :class="[
          `stagger-${idx + 1}`,
          idx === 0 ? 'border-2 border-[#68B0AB] ring-4 ring-[#68B0AB]/20' : '',
        ]"
      >
        <div class="flex items-center justify-between">
          <span
            class="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-base font-black"
            :class="
              idx === 0
                ? 'bg-[#68B0AB] text-[#1E3526]'
                : idx === 1
                  ? 'bg-[#1E3526] text-[#68B0AB]'
                  : 'bg-[#C8D5B9] text-[#1E3526]'
            "
          >
            #{{ idx + 1 }}
          </span>
          <span class="rounded-full bg-[#FAF3DD] border border-[#C8D5B9] px-3 py-1 text-xs font-extrabold text-[#1E3526]">
            {{ entry.tier.icon }} {{ entry.tier.label }}
          </span>
        </div>

        <h2 class="mt-4 text-lg font-extrabold text-[#1E3526] truncate">{{ entry.name }}</h2>
        <div class="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <AppIcon :name="entry.kind === 'culinary' ? 'canned-food' : 'old-people'" :size="18" />
          {{ entry.kind === "culinary" ? "UMKM Kuliner" : "Rumah Tangga" }} · {{ entry.credited_visits }} setoran
        </div>

        <div class="mt-5 grid grid-cols-2 gap-2.5">
          <div class="rounded-2xl bg-[#FAF3DD] p-3">
            <div class="text-[10px] font-semibold text-slate-500">Total Jelantah</div>
            <div class="mt-0.5 text-lg font-extrabold text-[#1E3526]">
              <AnimatedNumber :value="entry.total_l" :decimals="1" suffix=" L" />
            </div>
          </div>
          <div class="rounded-2xl bg-[#FAF3DD] p-3">
            <div class="text-[10px] font-semibold text-slate-500">Air Terlindungi</div>
            <div class="mt-0.5 text-lg font-extrabold text-[#68B0AB]">
              <AnimatedNumber :value="entry.water_saved_l" suffix=" L" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Full Ranking List -->
    <section class="wise-card animate-enter stagger-3 mt-7 rounded-[32px] p-6">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="text-base font-extrabold text-[#1E3526]">Daftar Peringkat Lengkap</h2>
        <span class="text-xs font-semibold text-slate-500">{{ filtered.length }} kontributor terdaftar</span>
      </div>

      <div v-if="filtered.length === 0" class="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
        Belum ada data peringkat tercatat saat ini.
      </div>

      <div v-else class="space-y-3">
        <div
          v-for="(entry, idx) in filtered"
          :key="entry.donor_id"
          class="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-[#FAF3DD] p-4 transition hover:bg-[#C8D5B9]/45 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex items-center gap-3.5 min-w-0">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1E3526] text-xs font-extrabold text-[#68B0AB]">
              {{ idx + 1 }}
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="truncate text-sm font-extrabold text-[#1E3526]">{{ entry.name }}</span>
                <span class="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#1E3526] border border-slate-200">
                  {{ entry.tier.icon }} {{ entry.tier.label }}
                </span>
              </div>
              <div class="mt-1.5 h-2 w-48 max-w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  class="h-full rounded-full bg-gradient-to-r from-[#1E3526] to-[#68B0AB] transition-all duration-700"
                  :style="{ width: `${Math.max(6, Math.round((entry.total_l / maxLiters) * 100))}%` }"
                ></div>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-4 text-xs font-mono">
            <span class="inline-flex items-center gap-1.5 font-extrabold text-[#1E3526]">
              <AppIcon name="water" :size="18" /> {{ entry.total_l }} L
            </span>
            <span class="inline-flex items-center gap-1.5 font-bold text-slate-600">
              <AppIcon name="environment" :size="18" /> {{ entry.co2_saved_kg }} kg CO₂e
            </span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
