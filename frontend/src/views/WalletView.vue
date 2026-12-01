<script setup lang="ts">
import { onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import AppIcon from "../components/AppIcon.vue";
import { ArrowUpRight } from "lucide-vue-next";

const auth = useAuthStore();
const scope = ref<"personal" | "culinary">("personal");
const data = ref<any>(null);
const amount = ref(10000);
const destination = ref("GoPay 0812-3456-7890");
const msg = ref("");
const err = ref("");
const busy = ref(false);

async function loadWallet() {
  err.value = "";
  data.value = await apiFetch(`/wallet?scope=${scope.value}`);
}

async function submitPayout() {
  busy.value = true;
  msg.value = "";
  err.value = "";
  try {
    await apiFetch("/payouts", {
      method: "POST",
      body: JSON.stringify({ scope: scope.value, amount: amount.value, destination: destination.value }),
    });
    msg.value = "Permintaan pencairan saldo berhasil diajukan!";
    await loadWallet();
  } catch (e: any) {
    err.value = e?.message || "Gagal mengajukan pencairan";
  } finally {
    busy.value = false;
  }
}

onMounted(loadWallet);
</script>

<template>
  <div class="mx-auto max-w-[1280px] px-6 py-8 md:px-10">
    <div class="animate-enter flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="text-2xl font-extrabold text-[#133C2D]">Dompet Sirkular & Voucher QR</h1>
        <p class="text-sm text-slate-600">Kelola saldo rupiah, pengajuan payout, dan kode QR voucher Anda.</p>
      </div>
      <div v-if="auth.actor?.culinary_donor_id" class="flex gap-2">
        <button @click="scope = 'personal'; loadWallet()" class="rounded-full px-4 py-2 text-xs font-bold cursor-pointer" :class="scope === 'personal' ? 'bg-[#133C2D] text-white' : 'bg-white border border-slate-300 text-slate-700'">
          Dompet Pribadi
        </button>
        <button @click="scope = 'culinary'; loadWallet()" class="rounded-full px-4 py-2 text-xs font-bold cursor-pointer" :class="scope === 'culinary' ? 'bg-[#E59A24] text-[#133C2D]' : 'bg-white border border-slate-300 text-slate-700'">
          Dompet UMKM Kuliner
        </button>
      </div>
    </div>

    <div v-if="msg" class="mb-4 rounded-2xl border border-[#E59A24] bg-[#FEF3C7] p-3 text-xs font-bold text-[#133C2D]">{{ msg }}</div>
    <div v-if="err" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">{{ err }}</div>

    <template v-if="data">
      <div class="grid gap-4 sm:grid-cols-3 mb-6">
        <div class="wise-card-forest flex items-center gap-4 rounded-[28px] p-5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/95">
            <AppIcon name="economy" :size="30" />
          </div>
          <div>
            <div class="text-xs font-semibold text-[#FEF3C7]">Saldo Tersedia</div>
            <div class="mt-1 text-2xl font-extrabold text-[#E59A24]">
              <AnimatedNumber :value="Number(data.balance.available_idr || 0)" prefix="Rp " />
            </div>
          </div>
        </div>
        <div class="wise-card wise-card-hover flex items-center gap-4 rounded-[28px] p-5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FAF9F6]">
            <AppIcon name="event" :size="30" />
          </div>
          <div>
            <div class="text-xs font-semibold text-slate-500">Saldo Tertahan (Payout)</div>
            <div class="mt-1 text-2xl font-extrabold text-amber-700">
              <AnimatedNumber :value="Number(data.balance.held_idr || 0)" prefix="Rp " />
            </div>
          </div>
        </div>
        <div class="wise-card wise-card-hover flex items-center gap-4 rounded-[28px] p-5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FAF9F6]">
            <AppIcon name="gift" :size="30" />
          </div>
          <div>
            <div class="text-xs font-semibold text-slate-500">Green Points</div>
            <div class="mt-1 text-2xl font-extrabold text-[#133C2D]">
              <AnimatedNumber :value="Number(data.balance.available_points || 0)" suffix=" pts" />
            </div>
          </div>
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-12">
        <form @submit.prevent="submitPayout" class="wise-card rounded-[32px] p-6 space-y-4 lg:col-span-5">
          <h2 class="text-base font-extrabold text-[#133C2D]">Ajukan Pencairan Saldo (Payout)</h2>
          <div>
            <label class="mb-1 block text-xs font-bold text-[#133C2D]">Nominal (Rp)</label>
            <input v-model.number="amount" type="number" min="1000" required class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#133C2D]" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-[#133C2D]">Tujuan Rekening / E-Wallet</label>
            <input v-model="destination" required class="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#133C2D]" />
          </div>
          <button :disabled="busy" class="btn-lime flex w-full items-center justify-center gap-2 py-3 text-xs cursor-pointer">
            <ArrowUpRight class="h-4 w-4" /> {{ busy ? "Memproses..." : "Ajukan Pencairan" }}
          </button>
        </form>

        <div class="wise-card rounded-[32px] p-6 lg:col-span-7">
          <div class="flex items-center gap-2.5 mb-4">
            <AppIcon name="groceries" :size="24" />
            <h2 class="text-base font-extrabold text-[#133C2D]">Voucher QR Saya</h2>
          </div>
          <div v-if="data.vouchers.length === 0" class="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            Belum ada voucher. Tukarkan Green Points di Katalog Promo!
          </div>
          <div v-else class="grid gap-4 sm:grid-cols-2">
            <div v-for="v in data.vouchers" :key="v.id" class="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4">
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-extrabold text-[#133C2D]">{{ v.offer_title }}</span>
                <span class="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#133C2D]">{{ v.status }}</span>
              </div>
              <div class="text-xs text-slate-500 mt-0.5">{{ v.merchant_name }} · {{ v.points_cost }} pts</div>
              <div v-if="v.qrDataUrl" class="mt-3 flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-3">
                <img :src="v.qrDataUrl" alt="QR Voucher" class="h-36 w-36" />
                <code class="mt-2 max-w-full truncate text-[10px] text-slate-700">{{ v.qrToken }}</code>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
