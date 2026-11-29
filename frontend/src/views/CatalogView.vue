<script setup lang="ts">
import { onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import JelantahReactiveSimulator from "../components/JelantahReactiveSimulator.vue";
import { Gift, Sparkles } from "lucide-vue-next";

const auth = useAuthStore();
const offers = ref<any[]>([]);
const msg = ref("");
const err = ref("");
const busyId = ref<string | null>(null);

async function loadOffers() {
  const res = await apiFetch("/offers");
  offers.value = res.offers || [];
}

async function redeem(offerId: string) {
  busyId.value = offerId;
  msg.value = "";
  err.value = "";
  try {
    await apiFetch(`/offers/${offerId}/redeem`, { method: "POST", body: JSON.stringify({}) });
    msg.value = "Penukaran berhasil! Lihat QR voucher Anda di halaman Dompet.";
    await loadOffers();
  } catch (e: any) {
    err.value = e?.message || "Gagal menukar promo";
  } finally {
    busyId.value = null;
  }
}

onMounted(loadOffers);
</script>

<template>
  <div class="mx-auto max-w-[1280px] px-6 py-8 md:px-10">
    <div class="animate-enter mb-6">
      <span class="inline-block rounded-full bg-[#def7cd] px-4 py-1 text-xs font-extrabold text-[#123802]">
        Merchant UMKM Mitra
      </span>
      <h1 class="mt-2 text-2xl font-extrabold text-[#0e0f0c]">Katalog Promo Green Points</h1>
      <p class="mt-1 text-sm text-slate-600">Tukarkan Green Points Anda menjadi voucher QR siap pakai di mitra UMKM lokal.</p>
    </div>

    <div class="mb-7">
      <JelantahReactiveSimulator />
    </div>

    <div v-if="msg" class="mb-4 rounded-2xl border border-[#82eb34] bg-[#def7cd] p-3.5 text-xs font-bold text-[#123802]">{{ msg }}</div>
    <div v-if="err" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">{{ err }}</div>

    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <div
        v-for="(offer, i) in offers"
        :key="offer.id"
        class="wise-card wise-card-hover animate-enter flex flex-col justify-between rounded-[28px] p-5"
        :class="`stagger-${(i % 4) + 1}`"
      >
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="rounded-full bg-[#def7cd] px-3 py-1 text-[11px] font-extrabold text-[#123802]">
              {{ offer.merchant_name }}
            </span>
            <span class="text-xs font-mono font-bold text-slate-500">Stok: {{ offer.remaining }}</span>
          </div>
          <h3 class="mt-3 text-base font-extrabold text-[#0e0f0c]">{{ offer.title }}</h3>
          <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">{{ offer.terms }}</p>
        </div>

        <div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <div class="flex items-center gap-1.5 text-sm font-extrabold text-[#123802]">
            <Sparkles class="h-4 w-4 text-[#207505]" />
            {{ offer.price_points }} pts
          </div>
          <button
            v-if="auth.isAuthenticated"
            @click="redeem(offer.id)"
            :disabled="busyId === offer.id || offer.remaining <= 0"
            class="btn-lime flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer disabled:opacity-40"
          >
            <Gift class="h-3.5 w-3.5" />
            {{ busyId === offer.id ? "Menukar..." : "Tukar Poin" }}
          </button>
          <router-link v-else to="/masuk" class="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold text-[#0e0f0c]">
            Masuk untuk Tukar
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>
