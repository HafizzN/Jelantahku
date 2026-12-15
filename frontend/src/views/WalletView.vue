<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { oilSplashAt } from "../stores/ui";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import {
  Wallet,
  Clock,
  Sparkles,
  Landmark,
  Gift,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  RefreshCw,
  QrCode,
  Lock,
  X,
} from "lucide-vue-next";

const route = useRoute();
const auth = useAuthStore();
const scope = ref<"personal" | "culinary">(
  route.query.scope === "culinary" && auth.actor?.culinary_donor_id ? "culinary" : "personal"
);
const data = ref<any>(null);
const ledgerFilter = ref<"all" | "cash" | "points">("all");
const showPayoutModal = ref(false);
const activeQrVoucher = ref<any>(null);

const amount = ref(10000);
const destination = ref("GoPay 0812-3456-7890");
const msg = ref("");
const err = ref("");
const busy = ref(false);

const availableIdr = computed(() => Number(data.value?.balance?.available_idr || 0));
const heldIdr = computed(() => Number(data.value?.balance?.held_idr || 0));
const availablePoints = computed(() => Number(data.value?.balance?.available_points || 0));
const issuedVouchersCount = computed(
  () => (data.value?.vouchers || []).filter((v: any) => v.status === "issued").length
);

// Minimum penarikan mengikuti Pengaturan Admin yang dikirim server.
const minPayout = computed(() => Number(data.value?.minPayoutIdr || 0) || 20000);
const minPayoutLabel = computed(() => `Rp${minPayout.value.toLocaleString("id-ID")}`);
watch(minPayout, (min) => {
  if (!amount.value || amount.value < min) amount.value = min;
});

const latestPayout = computed(() => (data.value?.payouts || [])[0] || null);

const filteredLedger = computed(() => {
  const rows = data.value?.ledger || [];
  if (ledgerFilter.value === "cash") {
    return rows.filter((r: any) => Number(r.cash_delta || 0) !== 0 || Number(r.held_delta || 0) !== 0);
  }
  if (ledgerFilter.value === "points") {
    return rows.filter((r: any) => Number(r.points_delta || 0) !== 0);
  }
  return rows;
});

const payoutError = computed(() => {
  if (!amount.value || amount.value < minPayout.value) return `Nominal minimum ${minPayoutLabel.value}.`;
  if (amount.value > availableIdr.value) {
    return `Melebihi saldo tersedia Rp ${availableIdr.value.toLocaleString("id-ID")}.`;
  }
  if (!destination.value.trim()) return "Tujuan rekening / e-wallet wajib diisi.";
  return "";
});

function ledgerTitle(entry: any) {
  const map: Record<string, string> = {
    earn: "Setoran jelantah dikreditkan",
    hold: "Pencairan diajukan (ditahan)",
    pay: "Pencairan saldo berhasil dibayar",
    release: "Dana ditahan dilepas",
    redeem: "Tukar voucher Green Points",
    refund: "Pengembalian poin voucher",
  };
  return map[entry.kind] || `Mutasi (${entry.kind})`;
}

function ledgerIconKind(kind: string) {
  if (kind === "earn" || kind === "refund") return "earn";
  if (kind === "redeem") return "redeem";
  return "hold";
}

function fmtDelta(val: number, isRp = true) {
  const n = Number(val || 0);
  if (n === 0) return "—";
  const prefix = n > 0 ? "+" : "−";
  const abs = Math.abs(n).toLocaleString("id-ID");
  return isRp ? `${prefix}Rp${abs}` : `${prefix}${abs}`;
}

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) +
    ", " +
    d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

async function loadWallet() {
  err.value = "";
  try {
    data.value = await apiFetch(`/wallet?scope=${scope.value}`);
  } catch (e: any) {
    err.value = e?.message || "Gagal memuat dompet";
  }
}

async function submitPayout(ev: MouseEvent) {
  if (payoutError.value) return;
  busy.value = true;
  msg.value = "";
  err.value = "";
  try {
    await apiFetch("/payouts", {
      method: "POST",
      body: JSON.stringify({ scope: scope.value, amount: amount.value, destination: destination.value }),
    });
    const rect = (ev.currentTarget as HTMLElement | null)?.getBoundingClientRect?.();
    if (rect) oilSplashAt(rect.left + rect.width / 2, rect.top + rect.height / 2, { drops: 10, size: 1.0 });
    showPayoutModal.value = false;
    msg.value = "Permintaan pencairan saldo berhasil diajukan! Saldo dipindah sementara ke ditahan.";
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
  <div class="pg-dompet">
    <!-- Scope switcher when user owns a Culinary UMKM -->
    <div v-if="auth.actor?.culinary_donor_id" class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div class="seg" role="group" aria-label="Pilih dompet">
        <button type="button" :aria-pressed="scope === 'personal'" @click="scope = 'personal'; loadWallet()">
          Dompet Pribadi
        </button>
        <button type="button" :aria-pressed="scope === 'culinary'" @click="scope = 'culinary'; loadWallet()">
          Dompet UMKM Kuliner
        </button>
      </div>
      <span class="sync"><span class="live"></span>Diperbarui langsung</span>
    </div>

    <div v-if="msg" class="mb-4 rounded-2xl border border-[#14B8A6]/40 bg-[#D5EDE6] p-3.5 text-xs font-bold text-[#0B1F1C]">
      {{ msg }}
    </div>
    <div v-if="err" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
      {{ err }}
    </div>

    <template v-if="data">
      <!-- DARK FOREST 3-COLUMN BALANCE HERO -->
      <section class="balance animate-enter" aria-label="Ringkasan saldo">
        <div class="bal-grid">
          <div class="bal-item">
            <small><Wallet class="h-4 w-4" /> Saldo tersedia</small>
            <div class="v num">
              <AnimatedNumber :value="availableIdr" prefix="Rp " />
            </div>
            <p class="bal-sub">Bisa dicairkan · minimum {{ minPayoutLabel }}</p>
          </div>

          <div class="bal-item sec">
            <small><Clock class="h-4 w-4" /> Sedang dicairkan</small>
            <div class="v num">
              <AnimatedNumber :value="heldIdr" prefix="Rp " />
            </div>
            <p class="bal-sub">Ditahan sampai transfer selesai</p>
          </div>

          <div class="bal-item sec pts">
            <small><Sparkles class="h-4 w-4" /> Green Points</small>
            <div class="v num">
              <AnimatedNumber :value="availablePoints" />
            </div>
            <p class="bal-sub">{{ issuedVouchersCount }} voucher aktif</p>
          </div>
        </div>

        <div class="bal-actions">
          <button type="button" class="btn-lime-cta" @click="showPayoutModal = true">
            <Landmark class="h-4 w-4" /> Cairkan saldo
          </button>
          <router-link :to="scope === 'culinary' ? '/katalog?scope=culinary' : '/katalog'" class="btn-ghost-dark">
            <Gift class="h-4 w-4" /> Tukar poin
          </router-link>
          <router-link to="/setor/baru" class="btn-ghost-dark">
            <Plus class="h-4 w-4" /> Setor lagi
          </router-link>
        </div>
      </section>

      <!-- MAIN 2-COLUMN GRID -->
      <div class="g-main mt-5">
        <!-- LEFT: RIWAYAT MUTASI -->
        <section class="d-card animate-enter" aria-labelledby="mutTitle">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 id="mutTitle" class="text-lg font-extrabold text-[var(--jk-ink)]">Riwayat mutasi</h2>
            <div class="seg" role="group" aria-label="Filter mutasi">
              <button type="button" :aria-pressed="ledgerFilter === 'all'" @click="ledgerFilter = 'all'">Semua</button>
              <button type="button" :aria-pressed="ledgerFilter === 'cash'" @click="ledgerFilter = 'cash'">Rupiah</button>
              <button type="button" :aria-pressed="ledgerFilter === 'points'" @click="ledgerFilter = 'points'">Poin</button>
            </div>
          </div>

          <div v-if="filteredLedger.length === 0" class="rounded-2xl border border-dashed border-[var(--jk-line-strong)] p-8 text-center text-xs text-[var(--jk-ink-3)]">
            Belum ada mutasi transaksi pada filter ini.
          </div>

          <div v-else class="overflow-x-auto">
            <table class="d-table">
              <thead>
                <tr>
                  <th>Transaksi</th>
                  <th class="r">Tersedia</th>
                  <th class="r">Ditahan</th>
                  <th class="r">Poin</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="entry in filteredLedger" :key="entry.id">
                  <td>
                    <div class="flex items-center gap-3">
                      <span class="mut-ic" :class="`mut-${ledgerIconKind(entry.kind)}`">
                        <Gift v-if="entry.kind === 'redeem'" class="h-4 w-4" />
                        <ArrowUpRight v-else-if="entry.kind === 'hold' || entry.kind === 'pay'" class="h-4 w-4" />
                        <ArrowDownLeft v-else class="h-4 w-4" />
                      </span>
                      <div>
                        <b class="text-xs sm:text-sm text-[var(--jk-ink)]">{{ ledgerTitle(entry) }}</b>
                        <div class="text-[11px] text-[var(--jk-ink-3)]">{{ fmtTime(entry.created_at) }}</div>
                      </div>
                    </div>
                  </td>
                  <td
                    class="r num text-xs sm:text-sm"
                    :class="Number(entry.cash_delta) > 0 ? 'pos' : Number(entry.cash_delta) < 0 ? 'neg' : 'zero'"
                  >
                    {{ fmtDelta(entry.cash_delta, true) }}
                  </td>
                  <td
                    class="r num text-xs sm:text-sm"
                    :class="Number(entry.held_delta) > 0 ? 'pos' : Number(entry.held_delta) < 0 ? 'neg' : 'zero'"
                  >
                    {{ fmtDelta(entry.held_delta, true) }}
                  </td>
                  <td
                    class="r num text-xs sm:text-sm"
                    :class="Number(entry.points_delta) > 0 ? 'pos' : Number(entry.points_delta) < 0 ? 'neg' : 'zero'"
                  >
                    {{ fmtDelta(entry.points_delta, false) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- RIGHT STACK: LATEST PAYOUT + VOUCHERS -->
        <div class="space-y-5">
          <!-- PAYOUT TIMELINE CARD -->
          <section class="d-card animate-enter" aria-labelledby="poTitle">
            <div class="flex items-center justify-between gap-2">
              <h2 id="poTitle" class="text-base font-extrabold text-[var(--jk-ink)]">
                {{ latestPayout ? `Pencairan #${String(latestPayout.id).slice(0, 6).toUpperCase()}` : "Status Pencairan" }}
              </h2>
              <span
                v-if="latestPayout"
                class="rounded-full px-3 py-1 text-[11px] font-bold uppercase"
                :class="latestPayout.status === 'paid' ? 'bg-[#D5EDE6] text-[#0F766E]' : 'bg-[#FEF3C7] text-[#92400E]'"
              >
                {{ latestPayout.status }}
              </span>
            </div>

            <template v-if="latestPayout">
              <div class="mt-3 text-2xl font-extrabold num text-[var(--jk-ink)]">
                Rp{{ Number(latestPayout.amount).toLocaleString("id-ID") }}
              </div>
              <p class="mt-0.5 mb-5 text-xs text-[var(--jk-ink-3)]">
                Ke {{ latestPayout.destination_token }} · biaya Rp0
              </p>

              <ol class="steps">
                <li class="done">
                  <span class="step-dot"><Check class="h-3.5 w-3.5" /></span>
                  <div>
                    <h4>Diajukan</h4>
                    <p>{{ fmtTime(latestPayout.created_at) }} · saldo dipindah ke ditahan</p>
                  </div>
                </li>
                <li :class="latestPayout.status === 'paid' ? 'done' : latestPayout.status === 'failed' ? '' : 'current'">
                  <span class="step-dot"><RefreshCw class="h-3.5 w-3.5" /></span>
                  <div>
                    <h4>Sedang diproses keuangan</h4>
                    <p>Referensi transfer memakai ID pencairan</p>
                  </div>
                </li>
                <li :class="latestPayout.status === 'paid' ? 'done' : ''">
                  <span class="step-dot"><Landmark class="h-3.5 w-3.5" /></span>
                  <div>
                    <h4>{{ latestPayout.status === "paid" ? "Berhasil dibayar" : "Menunggu selesai" }}</h4>
                    <p>Saldo ditahan kembali nol setelah transfer cocok</p>
                  </div>
                </li>
              </ol>
            </template>

            <div v-else class="mt-4 rounded-2xl border border-dashed border-[var(--jk-line-strong)] p-5 text-center text-xs text-[var(--jk-ink-3)]">
              Belum ada pengajuan pencairan.
              <button type="button" class="mt-2 block mx-auto font-bold text-[#14B8A6] underline cursor-pointer" @click="showPayoutModal = true">
                Ajukan pencairan sekarang →
              </button>
            </div>
          </section>

          <!-- VOUCHER QR SAYA -->
          <section class="d-card animate-enter">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-2">
                <QrCode class="h-4 w-4 text-[#14B8A6]" />
                <h2 class="text-base font-extrabold text-[var(--jk-ink)]">Voucher QR Saya</h2>
              </div>
              <span class="rounded-full bg-[var(--jk-tile-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-ink-2)]">
                {{ data.vouchers.length }}
              </span>
            </div>

            <div v-if="data.vouchers.length === 0" class="rounded-2xl border border-dashed border-[var(--jk-line-strong)] p-5 text-center text-xs text-[var(--jk-ink-3)]">
              Belum ada voucher. Tukarkan Green Points di Katalog Promo!
            </div>

            <div v-else class="space-y-3">
              <div
                v-for="v in data.vouchers"
                :key="v.id"
                class="rounded-2xl border border-[var(--jk-line)] bg-[var(--jk-tile-soft)] p-3.5"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-extrabold text-[var(--jk-ink)]">{{ v.offer_title }}</span>
                  <span class="rounded-full bg-[#D5EDE6] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#0F766E]">
                    {{ v.status }}
                  </span>
                </div>
                <div class="mt-0.5 text-[11px] text-[var(--jk-ink-3)]">{{ v.merchant_name }} · {{ v.points_cost }} pts</div>

                <button
                  v-if="v.qrDataUrl"
                  type="button"
                  class="qr-safe mt-3 flex w-full flex-col items-center rounded-2xl border border-slate-200 bg-white p-3 transition hover:scale-[1.01] cursor-pointer"
                  @click="activeQrVoucher = v"
                >
                  <img :src="v.qrDataUrl" alt="QR Voucher" class="h-32 w-32" />
                  <code class="mt-1.5 max-w-full truncate text-[10px] text-slate-700">{{ v.qrToken }}</code>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </template>

    <!-- PAYOUT MODAL -->
    <div v-if="showPayoutModal" class="jk-modal-bg" @click.self="showPayoutModal = false">
      <div class="jk-modal">
        <div class="flex items-center justify-between mb-1">
          <h2 class="text-lg font-extrabold text-[var(--jk-ink)]">Cairkan saldo</h2>
          <button type="button" class="close-btn" @click="showPayoutModal = false"><X class="h-4 w-4" /></button>
        </div>
        <p class="text-xs text-[var(--jk-ink-3)] mb-5">
          Tersedia <b class="num text-[var(--jk-ink)]">Rp {{ availableIdr.toLocaleString("id-ID") }}</b>
        </p>

        <form @submit.prevent="submitPayout($event as any)" class="space-y-4">
          <div>
            <label class="mb-1.5 block text-xs font-bold text-[var(--jk-ink-2)]">Nominal (Rp)</label>
            <input v-model.number="amount" type="number" :min="minPayout" step="1000" required class="w-input num" />
            <span v-if="payoutError" class="mt-1 block text-xs font-semibold text-[#B0453A]">{{ payoutError }}</span>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-bold text-[var(--jk-ink-2)]">Tujuan Rekening / E-Wallet</label>
            <input v-model="destination" required placeholder="GoPay / BCA / BRI..." class="w-input" />
          </div>

          <div class="space-y-1.5 rounded-2xl bg-[var(--jk-tile-soft)] p-3.5 text-xs">
            <div class="flex justify-between">
              <span class="text-[var(--jk-ink-3)]">Nominal</span>
              <b class="num text-[var(--jk-ink)]">Rp {{ Number(amount || 0).toLocaleString("id-ID") }}</b>
            </div>
            <div class="flex justify-between">
              <span class="text-[var(--jk-ink-3)]">Biaya transfer</span>
              <b class="text-[var(--jk-ink)]">Rp0</b>
            </div>
            <div class="flex justify-between border-t border-dashed border-[var(--jk-line-strong)] pt-2 font-extrabold text-sm">
              <span>Diterima</span>
              <span class="num text-[#14B8A6]">Rp {{ Number(amount || 0).toLocaleString("id-ID") }}</span>
            </div>
          </div>

          <p class="flex items-center gap-1.5 text-[11px] text-[var(--jk-ink-3)]">
            <Lock class="h-3.5 w-3.5 shrink-0" /> Pencairan terverifikasi langsung melalui buku besar JelantahKu.
          </p>

          <button type="submit" :disabled="busy || !!payoutError" class="pay-btn">
            {{ busy ? "Memproses…" : "Ajukan pencairan" }}
          </button>
        </form>
      </div>
    </div>

    <!-- ZOOMED QR MODAL -->
    <div v-if="activeQrVoucher" class="jk-modal-bg" @click.self="activeQrVoucher = null">
      <div class="jk-modal text-center">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-lg font-extrabold text-[var(--jk-ink)]">{{ activeQrVoucher.offer_title }}</h2>
          <button type="button" class="close-btn" @click="activeQrVoucher = null"><X class="h-4 w-4" /></button>
        </div>
        <p class="text-xs text-[var(--jk-ink-3)]">{{ activeQrVoucher.merchant_name }} · {{ activeQrVoucher.points_cost }} pts</p>
        <div class="qr-safe mx-auto my-4 w-fit rounded-2xl border border-slate-200 bg-white p-4">
          <img :src="activeQrVoucher.qrDataUrl" alt="QR Voucher" class="h-48 w-48" />
        </div>
        <code class="block truncate rounded-xl bg-[var(--jk-tile-soft)] px-3 py-2 font-mono text-[11px] text-[var(--jk-ink)]">
          {{ activeQrVoucher.qrToken }}
        </code>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pg-dompet {
  color: var(--jk-ink);
}

.sync {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
}
.sync .live {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #15803d;
  animation: pulse 2s infinite;
}
@keyframes pulse {
  70% {
    box-shadow: 0 0 0 8px rgba(21, 128, 61, 0);
  }
}

.balance {
  position: relative;
  overflow: hidden;
  border-radius: 30px;
  padding: 30px;
  color: #f3f5ef;
  background: radial-gradient(120% 140% at 100% 0%, #134e4a 0%, #0f2e2a 55%);
  box-shadow: 0 24px 50px -24px rgba(11, 31, 28, 0.55);
}
.balance::after {
  content: "";
  position: absolute;
  right: -80px;
  bottom: -120px;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  border: 44px solid rgba(127, 209, 190, 0.12);
  pointer-events: none;
}

.bal-grid {
  display: grid;
  grid-template-columns: 1.3fr 1fr 1fr;
  gap: 24px;
  position: relative;
  z-index: 1;
}
.bal-item small {
  display: flex;
  align-items: center;
  gap: 7px;
  color: rgba(243, 245, 239, 0.72);
  font-weight: 600;
  font-size: 13px;
}
.bal-item .v {
  font-weight: 800;
  font-size: 42px;
  letter-spacing: -0.025em;
  margin-top: 8px;
  line-height: 1;
}
.bal-item.sec .v {
  font-size: 30px;
}
.bal-item.pts .v {
  color: #f2c66d;
}
.bal-sub {
  margin-top: 8px;
  font-size: 12.5px;
  color: rgba(243, 245, 239, 0.7);
}
.bal-item + .bal-item {
  border-left: 1px solid rgba(243, 245, 239, 0.14);
  padding-left: 24px;
}

.bal-actions {
  display: flex;
  gap: 10px;
  margin-top: 26px;
  position: relative;
  z-index: 1;
  flex-wrap: wrap;
}
.btn-lime-cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 20px;
  border-radius: 999px;
  border: 0;
  font-size: 13.5px;
  font-weight: 800;
  cursor: pointer;
  background: #c6f432;
  color: #1a2e05;
  transition: transform 0.2s, background 0.2s;
}
.btn-lime-cta:hover {
  transform: translateY(-2px);
  background: #d4fa55;
}
.btn-ghost-dark {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(243, 245, 239, 0.3);
  color: #f3f5ef;
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
  transition: background 0.2s;
}
.btn-ghost-dark:hover {
  background: rgba(255, 255, 255, 0.1);
}

.g-main {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.d-card {
  background: var(--jk-tile);
  border: 1px solid var(--jk-tile-border);
  border-radius: 26px;
  padding: 22px;
  box-shadow: 0 10px 28px -18px rgba(11, 31, 28, 0.25);
}

.seg {
  display: inline-flex;
  padding: 4px;
  background: var(--jk-tile-soft);
  border: 1px solid var(--jk-line);
  border-radius: 999px;
  gap: 2px;
}
.seg button {
  min-height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  border: 0;
  background: transparent;
  font-weight: 700;
  font-size: 12.5px;
  color: var(--jk-ink-2);
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}
.seg button[aria-pressed="true"] {
  background: var(--jk-rail-active-bg);
  color: var(--jk-rail-active-fg);
}

.d-table {
  width: 100%;
  border-collapse: collapse;
}
.d-table th {
  text-align: left;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--jk-ink-3);
  font-weight: 800;
  padding: 10px 10px;
  border-bottom: 1px solid var(--jk-line);
}
.d-table td {
  padding: 13px 10px;
  border-bottom: 1px solid var(--jk-line);
  vertical-align: middle;
}
.d-table tr:last-child td {
  border-bottom: 0;
}
.d-table .r {
  text-align: right;
  white-space: nowrap;
}
.mut-ic {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  flex: none;
}
.mut-earn {
  background: rgba(15, 118, 110, 0.16);
  color: #14b8a6;
}
.mut-hold {
  background: rgba(20, 184, 166, 0.2);
  color: #0f766e;
}
.mut-redeem {
  background: #fef3c7;
  color: #92400e;
}
.pos {
  color: #15803d;
  font-weight: 800;
}
:where(html.dark) .pos {
  color: #4ade80;
}
.neg {
  color: var(--jk-ink);
  font-weight: 800;
}
.zero {
  color: var(--jk-ink-3);
}

/* Vertical steps timeline */
.steps {
  display: grid;
  gap: 0;
  list-style: none;
  margin: 0;
  padding: 0;
}
.steps li {
  display: grid;
  grid-template-columns: 32px 1fr;
  gap: 12px;
  position: relative;
  padding-bottom: 18px;
}
.steps li:last-child {
  padding-bottom: 0;
}
.steps li::before {
  content: "";
  position: absolute;
  left: 15px;
  top: 32px;
  bottom: 0;
  width: 2px;
  background: var(--jk-line-strong);
}
.steps li:last-child::before {
  display: none;
}
.steps li.done::before {
  background: #0f766e;
}
.step-dot {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--jk-tile-solid);
  border: 2px solid var(--jk-line-strong);
  color: var(--jk-ink-3);
  z-index: 1;
}
.done .step-dot {
  background: #0f766e;
  border-color: #0f766e;
  color: #fff;
}
.current .step-dot {
  background: var(--jk-tile-soft);
  border-color: #14b8a6;
  color: #14b8a6;
  box-shadow: 0 0 0 5px rgba(20, 184, 166, 0.2);
}
.steps h4 {
  font-size: 13.5px;
  font-weight: 800;
  color: var(--jk-ink);
  padding-top: 4px;
}
.steps p {
  font-size: 12px;
  color: var(--jk-ink-3);
}

/* Modal inputs (base .jk-modal styles live in style.css) */
.w-input {
  width: 100%;
  min-height: 46px;
  padding: 10px 14px;
  border-radius: 14px;
  border: 1.5px solid var(--jk-line-strong);
  background: var(--jk-input-bg);
  color: var(--jk-ink);
  font-weight: 700;
  font-size: 14px;
}
.pay-btn {
  width: 100%;
  min-height: 46px;
  border-radius: 999px;
  border: 0;
  cursor: pointer;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, #14b8a6, #0f766e);
}
.pay-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 960px) {
  .bal-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
  .bal-item + .bal-item {
    border-left: 0;
    padding-left: 0;
    border-top: 1px solid rgba(243, 245, 239, 0.14);
    padding-top: 16px;
  }
  .g-main {
    grid-template-columns: 1fr;
  }
}
</style>
