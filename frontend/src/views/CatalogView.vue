<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import AppIcon from "../components/AppIcon.vue";

const auth = useAuthStore();
const ui = useUiStore();
const offers = ref<any[]>([]);
const visibleOffers = computed(() => {
  const q = ui.searchQuery.trim().toLowerCase();
  if (!q) return offers.value;
  return offers.value.filter(
    (o) =>
      String(o.title || "").toLowerCase().includes(q) ||
      String(o.merchant_name || "").toLowerCase().includes(q)
  );
});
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
  <div class="py-2">
    <div class="animate-enter mb-6 flex items-center gap-3.5">
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80">
        <AppIcon name="groceries" :size="30" />
      </div>
      <div>
        <span class="inline-block rounded-full bg-[#C8D5B9] px-3 py-0.5 text-[11px] font-extrabold text-[#1E3526]">
          Merchant UMKM Mitra
        </span>
        <h1 class="mt-1 text-2xl font-extrabold text-[#1E3526]">Katalog Promo Green Points</h1>
      </div>
    </div>

    <div v-if="msg" class="mb-4 rounded-2xl border border-[#68B0AB] bg-[#C8D5B9] p-3.5 text-xs font-bold text-[#1E3526]">{{ msg }}</div>
    <div v-if="err" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">{{ err }}</div>

    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <div
        v-for="(offer, i) in visibleOffers"
        :key="offer.id"
        v-spotlight
        class="wise-card bento-organic animate-enter flex flex-col justify-between p-5"
        :class="`stagger-${(i % 4) + 1}`"
      >
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="rounded-full bg-[#C8D5B9] px-3 py-1 text-[11px] font-extrabold text-[#1E3526]">
              {{ offer.merchant_name }}
            </span>
            <span class="text-xs font-mono font-bold text-slate-500">Stok: {{ offer.remaining }}</span>
          </div>
          <h3 class="mt-3 text-base font-extrabold text-[#1E3526]">{{ offer.title }}</h3>
          <p class="mt-1.5 text-xs text-slate-600 leading-relaxed">{{ offer.terms }}</p>
        </div>

        <div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <div class="flex items-center gap-1.5 text-sm font-extrabold text-[#1E3526]">
            <AppIcon name="gift" :size="18" />
            {{ offer.price_points }} pts
          </div>
          <button
            v-if="auth.isAuthenticated"
            @click="redeem(offer.id)"
            :disabled="busyId === offer.id || offer.remaining <= 0"
            class="btn-lime flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer disabled:opacity-40"
          >
            {{ busyId === offer.id ? "Menukar..." : "Tukar Poin" }}
          </button>
          <router-link v-else to="/masuk" class="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold text-[#1E3526]">
            Masuk untuk Tukar
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>
