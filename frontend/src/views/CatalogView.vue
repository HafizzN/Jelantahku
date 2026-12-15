<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { oilSplashAt, useUiStore } from "../stores/ui";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import {
  Sparkles,
  QrCode,
  ArrowRight,
  Search,
  Store,
  Clock,
  X,
} from "lucide-vue-next";

const route = useRoute();
const auth = useAuthStore();
// Penukaran poin hanya untuk penyetor (rumah tangga & UMKM); akun staf tidak punya dompet.
const canRedeem = computed(() => auth.is("household") || auth.is("umkm"));
const hasCulinaryWallet = computed(() => Boolean(auth.actor?.culinary_donor_id));
const scope = ref<"personal" | "culinary">(
  route.query.scope === "culinary" && auth.actor?.culinary_donor_id ? "culinary" : "personal"
);
const scopeLabel = computed(() => (scope.value === "culinary" ? "Dompet UMKM Kuliner" : "Dompet Pribadi"));
const ui = useUiStore();

const offers = ref<any[]>([]);
const points = ref<number | null>(null);
const activeVoucher = ref<any>(null);
const filter = ref<"Semua" | "Terjangkau" | "Makanan" | "Minuman" | "Tersedia">("Semua");
const localQuery = ref("");
const pickOffer = ref<any>(null);
const qrModalVoucher = ref<any>(null);
const busy = ref(false);
const msg = ref("");
const err = ref("");

const filterTabs: Array<"Semua" | "Terjangkau" | "Makanan" | "Minuman" | "Tersedia"> = [
  "Semua",
  "Terjangkau",
  "Makanan",
  "Minuman",
  "Tersedia",
];

const artPalette = [
  "var(--jk-art-1, #D5EDE6)",
  "var(--jk-art-2, #A8DACF)",
  "var(--jk-art-3, #7FD1BE)",
  "var(--jk-art-4, #FDE7C2)",
];

function inferCategory(o: any): "Makanan" | "Minuman" | "Voucher" {
  const txt = `${o.title || ""} ${o.terms || ""}`.toLowerCase();
  if (/(teh|kopi|minum|jus|es |susu|latte|matcha)/.test(txt)) return "Minuman";
  if (/(makan|sate|nasi|gorengan|bakso|mie|rendang|kuliner|sarapan)/.test(txt)) return "Makanan";
  return "Voucher";
}

function extractBenefitBadge(o: any): { big: string; sub: string } {
  const t = String(o.title || "");
  const rpMatch = t.match(/Rp\s?([\d.]+)/i);
  if (rpMatch) {
    const raw = rpMatch[1].replace(/\./g, "");
    const num = Number(raw);
    if (num >= 1000) return { big: `Rp${Math.round(num / 1000)}rb`, sub: "potongan" };
    return { big: `Rp${rpMatch[1]}`, sub: "voucher" };
  }
  const pctMatch = t.match(/(\d+%)/);
  if (pctMatch) return { big: pctMatch[1], sub: "diskon" };
  if (/gratis/i.test(t)) return { big: "Gratis", sub: inferCategory(o).toLowerCase() };
  return { big: `${o.price_points}`, sub: "poin" };
}

const visibleOffers = computed(() => {
  const q = (localQuery.value || ui.searchQuery || "").trim().toLowerCase();
  const maxAffordable = points.value !== null ? points.value : 60;

  return offers.value.filter((o) => {
    if (filter.value === "Terjangkau" && Number(o.price_points) > maxAffordable) return false;
    if (filter.value === "Makanan" && inferCategory(o) !== "Makanan") return false;
    if (filter.value === "Minuman" && inferCategory(o) !== "Minuman") return false;
    if (filter.value === "Tersedia" && Number(o.remaining) <= 0) return false;
    if (!q) return true;
    return `${o.title} ${o.merchant_name} ${o.terms}`.toLowerCase().includes(q);
  });
});

async function loadWalletPoints() {
  if (!canRedeem.value) return;
  try {
    const w = await apiFetch<any>(`/wallet?scope=${scope.value}`);
    points.value = Number(w.balance?.available_points ?? 0);
    const issued = (w.vouchers || []).find((v: any) => v.status === "issued" && v.qrDataUrl);
    activeVoucher.value = issued || null;
  } catch {
    points.value = null;
    activeVoucher.value = null;
  }
}

async function switchScope(next: "personal" | "culinary") {
  if (scope.value === next) return;
  scope.value = next;
  msg.value = "";
  err.value = "";
  await loadWalletPoints();
}

async function loadData() {
  if (route.query.scope === "culinary" && auth.actor?.culinary_donor_id) {
    scope.value = "culinary";
  }
  try {
    const res = await apiFetch<{ offers: any[] }>("/offers");
    offers.value = res.offers || [];
  } catch (e: any) {
    err.value = e?.message || "Gagal memuat katalog";
  }

  await loadWalletPoints();
}

async function confirmRedeem(ev: MouseEvent) {
  if (!pickOffer.value) return;
  busy.value = true;
  msg.value = "";
  err.value = "";
  const targetOffer = pickOffer.value;

  try {
    const res = await apiFetch<any>(`/offers/${targetOffer.id}/redeem`, {
      method: "POST",
      body: JSON.stringify({ scope: scope.value }),
    });
    const rect = (ev.currentTarget as HTMLElement | null)?.getBoundingClientRect?.();
    if (rect) oilSplashAt(rect.left + rect.width / 2, rect.top + rect.height / 2, { drops: 12, size: 1.1 });

    pickOffer.value = null;
    msg.value = `Voucher "${targetOffer.title}" terbit! Perlihatkan QR kepada kasir ${targetOffer.merchant_name}.`;
    await loadData();
    if (activeVoucher.value || res?.voucher) {
      qrModalVoucher.value = activeVoucher.value || res.voucher;
    }
  } catch (e: any) {
    err.value = e?.message || "Gagal menukar promo";
  } finally {
    busy.value = false;
  }
}

onMounted(loadData);
</script>

<template>
  <div class="pg-katalog">
    <div v-if="hasCulinaryWallet" class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div class="seg" role="group" aria-label="Pilih dompet penukaran poin">
        <button type="button" :aria-pressed="scope === 'personal'" @click="switchScope('personal')">
          Dompet Pribadi
        </button>
        <button type="button" :aria-pressed="scope === 'culinary'" @click="switchScope('culinary')">
          Dompet UMKM Kuliner
        </button>
      </div>
      <span class="text-xs font-semibold text-[var(--jk-ink-3)]">
        Menukar memakai <b class="text-[var(--jk-ink)]">{{ scopeLabel }}</b>
      </span>
    </div>

    <div v-if="msg" class="mb-4 rounded-2xl border border-[#14B8A6]/40 bg-[#D5EDE6] p-3.5 text-xs font-bold text-[#0B1F1C]">
      {{ msg }}
    </div>
    <div v-if="err" class="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
      {{ err }}
    </div>

    <!-- HERO POINTS + ACTIVE QR VOUCHER CARD -->
    <section class="pts-hero animate-enter">
      <span class="coin" aria-hidden="true">
        <Sparkles class="h-7 w-7" />
      </span>

      <div>
        <div class="pts-label">Green Points tersedia</div>
        <div v-if="points !== null" class="v num">
          <AnimatedNumber :value="points" />
        </div>
        <div v-else-if="auth.isAuthenticated && !canRedeem" class="mt-1 text-xs font-semibold text-[var(--jk-ink-3)]">
          Poin hanya dimiliki rumah tangga dan UMKM.
        </div>
        <div v-else class="mt-1">
          <router-link to="/masuk" class="inline-flex items-center gap-1.5 rounded-full bg-[#0F2E2A] px-4 py-1.5 text-xs font-bold text-[#FBBF24]">
            Masuk untuk lihat poin <ArrowRight class="h-3.5 w-3.5" />
          </router-link>
        </div>
      </div>

      <button
        v-if="activeVoucher"
        type="button"
        class="active-v"
        @click="qrModalVoucher = activeVoucher"
      >
        <span class="mini-qr"><QrCode class="h-5 w-5" /></span>
        <span class="min-w-0">
          <b class="block truncate text-sm text-[var(--jk-ink)]">{{ activeVoucher.offer_title }}</b>
          <small class="block truncate text-xs text-[var(--jk-ink-3)]">
            {{ activeVoucher.merchant_name }} · Aktif
          </small>
        </span>
        <ArrowRight class="h-4 w-4 shrink-0 text-[var(--jk-ink-2)]" />
      </button>

      <router-link
        v-else-if="canRedeem"
        :to="scope === 'culinary' ? '/dompet?scope=culinary' : '/dompet'"
        class="active-v"
      >
        <span class="mini-qr"><QrCode class="h-5 w-5" /></span>
        <span>
          <b class="block text-sm text-[var(--jk-ink)]">Voucher QR Saya</b>
          <small class="block text-xs text-[var(--jk-ink-3)]">Buka Dompet untuk cek QR</small>
        </span>
        <ArrowRight class="h-4 w-4 shrink-0 text-[var(--jk-ink-2)]" />
      </router-link>
    </section>

    <!-- FILTER CHIPS & SEARCH -->
    <div class="filters mt-5" role="group" aria-label="Filter kategori">
      <button
        v-for="tab in filterTabs"
        :key="tab"
        type="button"
        class="chip-btn"
        :aria-pressed="filter === tab"
        @click="filter = tab"
      >
        {{ tab }}
      </button>

      <label class="f-search">
        <Search class="h-4 w-4 f-search-ic" />
        <input v-model="localQuery" type="text" placeholder="Cari merchant atau promo…" />
      </label>
    </div>

    <!-- OFFERS GRID -->
    <section v-if="visibleOffers.length === 0" class="mt-6 rounded-3xl border border-dashed border-[var(--jk-line-strong)] p-10 text-center text-sm text-[var(--jk-ink-3)]">
      Tidak ada penawaran yang cocok dengan filter Anda.
    </section>

    <section v-else class="offers mt-5" aria-label="Daftar penawaran">
      <article
        v-for="(offer, i) in visibleOffers"
        :key="offer.id"
        class="offer animate-enter"
        :style="{ animationDelay: `${i * 50}ms` }"
      >
        <div class="art" :style="{ background: artPalette[i % artPalette.length] }">
          <span class="ring" aria-hidden="true"></span>
          <span
            class="stock-pill"
            :class="Number(offer.remaining) <= 0 ? 'out' : Number(offer.remaining) < 10 ? 'low' : 'ok'"
          >
            {{ Number(offer.remaining) <= 0 ? "Stok habis" : `Sisa ${offer.remaining}` }}
          </span>
          <div class="benefit">
            {{ extractBenefitBadge(offer).big }}
            <small>{{ extractBenefitBadge(offer).sub }}</small>
          </div>
        </div>

        <div class="body">
          <h3>{{ offer.title }}</h3>
          <div class="meta"><Store class="h-3.5 w-3.5 shrink-0" /> {{ offer.merchant_name }}</div>
          <div class="meta"><Clock class="h-3.5 w-3.5 shrink-0" /> {{ offer.terms }}</div>

          <div class="foot">
            <div>
              <div class="price">
                <Sparkles class="h-4 w-4 text-[#D97706]" />
                <span class="num">{{ offer.price_points }}</span>
                <small class="text-xs font-semibold text-[var(--jk-ink-3)]">poin</small>
              </div>
              <div
                v-if="points !== null && Number(offer.remaining) > 0 && Number(offer.price_points) > points"
                class="mt-0.5 text-[11px] font-bold text-[#D97706]"
              >
                Kurang {{ Number(offer.price_points) - points }} poin
              </div>
            </div>

            <span v-if="auth.isAuthenticated && !canRedeem" class="redeem-btn ghost" title="Penukaran poin hanya untuk rumah tangga dan UMKM">
              Khusus penyetor
            </span>
            <button
              v-else-if="auth.isAuthenticated"
              type="button"
              class="redeem-btn"
              :class="
                Number(offer.remaining) <= 0 || (points !== null && Number(offer.price_points) > points)
                  ? 'ghost'
                  : 'primary'
              "
              :disabled="Number(offer.remaining) <= 0 || (points !== null && Number(offer.price_points) > points)"
              @click="pickOffer = offer"
            >
              {{ Number(offer.remaining) <= 0 ? "Habis" : "Tukar" }}
            </button>
            <router-link v-else to="/masuk" class="redeem-btn ghost">
              Masuk
            </router-link>
          </div>
        </div>
      </article>
    </section>

    <!-- CONFIRM REDEEM MODAL -->
    <div v-if="pickOffer" class="jk-modal-bg" @click.self="pickOffer = null">
      <div class="jk-modal">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-extrabold text-[var(--jk-ink)]">Tukar poin</h2>
          <button type="button" class="close-btn" @click="pickOffer = null"><X class="h-4 w-4" /></button>
        </div>

        <div class="rounded-2xl p-5" :style="{ background: artPalette[0] }">
          <div class="text-xl font-extrabold text-[#0B1F1C]">{{ pickOffer.title }}</div>
          <div class="mt-0.5 text-xs font-semibold text-[#36504A]">{{ pickOffer.merchant_name }}</div>
        </div>

        <div class="mt-4 space-y-2 rounded-2xl bg-[var(--jk-tile-soft)] p-4 text-xs">
          <div v-if="hasCulinaryWallet" class="flex justify-between">
            <span class="text-[var(--jk-ink-3)]">Sumber poin</span>
            <b class="text-[var(--jk-ink)]">{{ scopeLabel }}</b>
          </div>
          <div class="flex justify-between">
            <span class="text-[var(--jk-ink-3)]">Poin Anda</span>
            <b class="num text-[var(--jk-ink)]">{{ points ?? "-" }}</b>
          </div>
          <div class="flex justify-between">
            <span class="text-[var(--jk-ink-3)]">Harga promo</span>
            <b class="num text-[var(--jk-ink)]">−{{ pickOffer.price_points }} pts</b>
          </div>
          <div v-if="points !== null" class="flex justify-between border-t border-dashed border-[var(--jk-line-strong)] pt-2 font-extrabold">
            <span>Sisa poin</span>
            <span class="num text-[#14B8A6]">{{ points - Number(pickOffer.price_points) }} pts</span>
          </div>
        </div>

        <p class="mt-3 text-xs text-[var(--jk-ink-3)]">{{ pickOffer.terms }}</p>

        <button type="button" class="redeem-btn primary mt-5 w-full py-3" :disabled="busy" @click="confirmRedeem($event)">
          {{ busy ? "Menerbitkan voucher…" : `Tukar ${pickOffer.price_points} poin` }}
        </button>
      </div>
    </div>

    <!-- ACTIVE QR VOUCHER MODAL -->
    <div v-if="qrModalVoucher" class="jk-modal-bg" @click.self="qrModalVoucher = null">
      <div class="jk-modal text-center">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-lg font-extrabold text-[var(--jk-ink)]">{{ qrModalVoucher.offer_title }}</h2>
          <button type="button" class="close-btn" @click="qrModalVoucher = null"><X class="h-4 w-4" /></button>
        </div>
        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#D5EDE6] px-3 py-1 text-xs font-bold text-[#0F766E]">
          <span class="h-2 w-2 rounded-full bg-[#15803D]"></span> Aktif
        </span>
        <p class="mt-2 text-xs text-[var(--jk-ink-3)]">{{ qrModalVoucher.merchant_name }} · {{ qrModalVoucher.points_cost }} pts</p>

        <div v-if="qrModalVoucher.qrDataUrl" class="qr-safe qr-box">
          <img :src="qrModalVoucher.qrDataUrl" alt="QR Voucher" class="h-44 w-44" />
        </div>

        <div v-if="qrModalVoucher.qrToken" class="ticket">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="text-[#C8D5B9]/75">Kode Voucher</span>
            <code class="font-mono text-xs font-bold tracking-wider text-[#FBBF24] truncate">{{ qrModalVoucher.qrToken }}</code>
          </div>
        </div>

        <p class="mt-3 text-xs text-[var(--jk-ink-3)]">Tunjukkan QR ini ke kasir merchant mitra JelantahKu.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pg-katalog {
  --jk-art-1: #d5ede6;
  --jk-art-2: #b9e4d9;
  --jk-art-3: #8dd8c7;
  --jk-art-4: #fde7c2;
  color: var(--jk-ink);
}
.seg {
  display: inline-flex;
  padding: 3px;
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
:where(html.dark) .pg-katalog {
  --jk-art-1: #1a3b34;
  --jk-art-2: #16443a;
  --jk-art-3: #1e4b40;
  --jk-art-4: #433015;
}

.pts-hero {
  display: flex;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
  padding: 24px 28px;
  border-radius: 28px;
  background: linear-gradient(120deg, #d5ede6, #7fd1be);
  color: #0b1f1c;
}
:where(html.dark) .pts-hero {
  background: linear-gradient(120deg, #163d35, #0f5f57);
  color: #f3f5ef;
}
.pts-label {
  font-size: 13px;
  font-weight: 700;
  opacity: 0.8;
}
.coin {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #d97706;
  color: #fff;
  box-shadow:
    inset 0 -4px 0 rgba(0, 0, 0, 0.15),
    0 10px 24px -8px rgba(200, 144, 43, 0.75);
}
.pts-hero .v {
  font-size: 44px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
}
.active-v {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--jk-tile-solid);
  padding: 11px 14px 11px 11px;
  border-radius: 20px;
  border: 1px solid var(--jk-line);
  box-shadow: 0 6px 18px -10px rgba(11, 31, 28, 0.25);
  text-decoration: none;
  cursor: pointer;
  text-align: left;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.active-v:hover {
  transform: translateY(-2px);
}
.mini-qr {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #0f2e2a;
  color: #fbbf24;
  display: grid;
  place-items: center;
  flex: none;
}

.filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.chip-btn {
  min-height: 38px;
  padding: 0 15px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  border: 1.5px solid var(--jk-line-strong);
  background: transparent;
  color: var(--jk-ink-2);
  transition: all 0.2s ease;
}
.chip-btn[aria-pressed="true"] {
  background: var(--jk-rail-active-bg);
  color: var(--jk-rail-active-fg);
  border-color: transparent;
}
.f-search {
  position: relative;
  margin-left: auto;
  min-width: 240px;
}
.f-search-ic {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--jk-ink-3);
}
.f-search input {
  width: 100%;
  height: 40px;
  padding: 0 14px 0 38px;
  border-radius: 99px;
  border: 1.5px solid var(--jk-line);
  background: var(--jk-input-bg);
  color: var(--jk-ink);
  font-size: 13px;
  font-weight: 600;
  outline: none;
}
.f-search input:focus {
  border-color: #14b8a6;
}

.offers {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 18px;
}
.offer {
  display: flex;
  flex-direction: column;
  border-radius: 24px;
  overflow: hidden;
  background: var(--jk-tile-solid);
  border: 1px solid var(--jk-line);
  box-shadow: 0 10px 26px -18px rgba(11, 31, 28, 0.25);
  transition:
    transform 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.3s ease;
}
.offer:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 34px -18px rgba(11, 31, 28, 0.35);
}
.art {
  height: 145px;
  position: relative;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.art .ring {
  position: absolute;
  width: 210px;
  height: 210px;
  border-radius: 50%;
  border: 26px solid rgba(255, 255, 255, 0.22);
  right: -60px;
  top: -80px;
}
.benefit {
  font-size: 36px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--jk-ink);
  position: relative;
  text-align: center;
  line-height: 1.05;
}
.benefit small {
  display: block;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  opacity: 0.75;
}
.stock-pill {
  position: absolute;
  top: 12px;
  left: 12px;
  border-radius: 99px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 800;
}
.stock-pill.ok {
  background: var(--jk-pill-bg);
  color: var(--jk-ink);
}
.stock-pill.low {
  background: #fef3c7;
  color: #7a5410;
}
.stock-pill.out {
  background: #f6dcd6;
  color: #b0453a;
}

.body {
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}
.body h3 {
  font-size: 16.5px;
  font-weight: 800;
  color: var(--jk-ink);
}
.meta {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
}
.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px dashed var(--jk-line-strong);
  gap: 10px;
}
.price {
  font-weight: 800;
  font-size: 17px;
  display: flex;
  gap: 5px;
  align-items: center;
  color: var(--jk-ink);
}
.redeem-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 0 18px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  border: 0;
  cursor: pointer;
  text-decoration: none;
  transition: transform 0.2s, opacity 0.2s;
}
.redeem-btn.primary {
  background: linear-gradient(135deg, #14b8a6, #0f766e);
  color: #fff;
}
.redeem-btn.primary:hover:not(:disabled) {
  transform: translateY(-1px);
}
.redeem-btn.ghost {
  background: transparent;
  border: 1.5px solid var(--jk-line-strong);
  color: var(--jk-ink);
}
.redeem-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Modals (base .jk-modal styles live in style.css) */
.qr-box {
  padding: 16px;
  background: #ffffff;
  border-radius: 20px;
  border: 1px solid var(--jk-line);
  margin: 16px auto;
  width: fit-content;
}
.ticket {
  border-radius: 20px;
  background: #0f2e2a;
  color: #f3f5ef;
  padding: 16px 20px;
  position: relative;
}
.ticket::before,
.ticket::after {
  content: "";
  position: absolute;
  top: 50%;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--jk-tile-solid);
  transform: translateY(-50%);
}
.ticket::before {
  left: -10px;
}
.ticket::after {
  right: -10px;
}

@media (max-width: 640px) {
  .f-search {
    margin-left: 0;
    width: 100%;
  }
  .active-v {
    margin-left: 0;
    width: 100%;
  }
}
</style>
