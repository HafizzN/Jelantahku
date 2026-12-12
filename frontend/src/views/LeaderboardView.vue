<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import AnimatedNumber from "../components/AnimatedNumber.vue";
import { ArrowUpRight, Crown, Droplets, Flame, Leaf, Plus, RefreshCw, Sparkles, Store, Users, Fuel } from "lucide-vue-next";

interface Tier {
  key: "starter" | "river" | "hero" | "champion";
  label: string;
  icon: string;
  min_l: number;
  next_label: string | null;
  next_at_l: number | null;
}
interface Row {
  rank: number;
  donor_id: string;
  name: string;
  kind: "household" | "culinary";
  credited_visits: number;
  total_l: number;
  lifetime_l: number;
  gain_7d: number;
  rank_change: number | null;
  water_saved_l: number;
  co2_saved_kg: number;
  points: number;
  tier: Tier;
}
interface Summary {
  period?: "all" | "30d";
  star?: { donor_id: string; name: string; kind: string; gain_7d: number; rank: number } | null;
  participants: number;
  total_l: number;
  deposits: number;
  co2_saved_kg: number;
  water_saved_l: number;
}

const auth = useAuthStore();
const ui = useUiStore();

const items = ref<Row[]>([]);
const tiers = ref<Omit<Tier, "next_label" | "next_at_l">[]>([]);
const summary = ref<Summary>({ participants: 0, total_l: 0, deposits: 0, co2_saved_kg: 0, water_saved_l: 0 });
const filter = ref<"all" | "household" | "culinary">("all");
const loading = ref(true);
const period = ref<"all" | "30d">("all");
const periodTabs = [
  { key: "all", label: "Sepanjang waktu" },
  { key: "30d", label: "30 hari" },
] as const;

const filterTabs = [
  { key: "all", label: "Semua" },
  { key: "household", label: "Rumah tangga" },
  { key: "culinary", label: "UMKM kuliner" },
] as const;

const cleanName = (n: string) => String(n || "").replace(/\s*\(.*\)\s*$/, "") || "Penyetor";
function initials(n: string) {
  const parts = cleanName(n).split(/\s+/).filter((w) => /^[A-Za-z]/.test(w));
  return (parts[0]?.[0] || "?").toUpperCase() + (parts[1]?.[0] || "").toUpperCase();
}
function hue(n: string) {
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
const fmtL = (v: number) =>
  Number(v || 0).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

const canDeposit = computed(() => auth.is("household") || auth.is("umkm"));
function isMe(row: Row) {
  if (!auth.actor) return false;
  return row.donor_id === auth.actor.personal_donor_id || row.donor_id === auth.actor.culinary_donor_id;
}

const filtered = computed(() => {
  const q = ui.searchQuery.trim().toLowerCase();
  return items.value.filter(
    (i) => (filter.value === "all" || i.kind === filter.value) && (!q || i.name.toLowerCase().includes(q))
  );
});

// Podium order 2 - 1 - 3; empty seats are kept so the podium never collapses.
const podium = computed(() =>
  [1, 0, 2].map((idx) => ({ place: idx + 1, row: filtered.value[idx] as Row | undefined }))
);
const leaderL = computed(() => Math.max(filtered.value[0]?.total_l || 0, 1));

const meIndex = computed(() => filtered.value.findIndex(isMe));
const meRow = computed(() => (meIndex.value >= 0 ? filtered.value[meIndex.value] : null));
const gapToNext = computed(() => {
  if (meIndex.value <= 0 || !meRow.value) return 0;
  return Math.max(0, filtered.value[meIndex.value - 1].total_l - meRow.value.total_l);
});
const tierProgress = computed(() => {
  const t = meRow.value?.tier;
  if (!t || t.next_at_l === null) return 100;
  return Math.min(100, ((meRow.value!.lifetime_l - t.min_l) / (t.next_at_l - t.min_l)) * 100);
});

const tierCounts = computed(() => {
  const m: Record<string, number> = {};
  for (const r of filtered.value) m[r.tier.key] = (m[r.tier.key] || 0) + 1;
  return m;
});

async function load() {
  loading.value = true;
  try {
    const res = await apiFetch<{ leaderboard: Row[]; tiers: any[]; summary: Summary }>(
      `/leaderboard?period=${period.value}`
    );
    items.value = res.leaderboard || [];
    tiers.value = [...(res.tiers || [])].reverse();
    if (res.summary) summary.value = res.summary;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(period, load);

function changeLabel(c: number | null) {
  if (c === null) return { cls: "new", text: "Baru", title: "Baru masuk papan minggu ini" };
  if (c > 0) return { cls: "up", text: `▲ ${c}`, title: `Naik ${c} peringkat dalam 7 hari` };
  if (c < 0) return { cls: "down", text: `▼ ${-c}`, title: `Turun ${-c} peringkat dalam 7 hari` };
  return { cls: "same", text: "–", title: "Peringkat tetap dalam 7 hari" };
}
const starRow = computed(() => items.value.find((r) => r.donor_id === summary.value.star?.donor_id) || null);
</script>

<template>
  <div class="lb">
    <!-- HERO -->
    <section class="hero" aria-labelledby="lbTitle">
      <div class="hero-glow" aria-hidden="true"></div>
      <div class="hero-top">
        <div>
          <span class="eyebrow"><span class="live"></span> Pilot Kota Padang · langsung dari setoran terkredit</span>
          <h1 id="lbTitle">Papan Pahlawan Jelantah</h1>
          <p>Setiap liter yang disetor menjauhkan minyak bekas dari sungai dan mengubahnya jadi biofuel.</p>
        </div>
        <div class="hero-actions">
          <div class="seg period" role="group" aria-label="Periode peringkat">
            <button
              v-for="t in periodTabs"
              :key="t.key"
              type="button"
              :aria-pressed="period === t.key"
              @click="period = t.key"
            >
              {{ t.label }}
            </button>
          </div>
          <button type="button" class="hero-refresh" :disabled="loading" title="Segarkan peringkat" @click="load">
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          </button>
        </div>
      </div>

      <div class="stats">
        <div class="stat">
          <Fuel class="h-4 w-4" />
          <b class="num"><AnimatedNumber :value="summary.total_l" :decimals="1" suffix=" L" /></b>
          <small>jelantah terkumpul{{ period === "30d" ? " · 30 hari" : "" }}</small>
        </div>
        <div class="stat">
          <Leaf class="h-4 w-4" />
          <b class="num"><AnimatedNumber :value="summary.co2_saved_kg" :decimals="0" suffix=" kg" /></b>
          <small>CO₂ dicegah</small>
        </div>
        <div class="stat">
          <Droplets class="h-4 w-4" />
          <b class="num"><AnimatedNumber :value="summary.water_saved_l / 1000" :decimals="0" suffix=" rb L" /></b>
          <small>air terlindungi</small>
        </div>
        <div class="stat">
          <Users class="h-4 w-4" />
          <b class="num"><AnimatedNumber :value="summary.participants" /></b>
          <small>pahlawan · {{ summary.deposits }} setoran</small>
        </div>
      </div>

      <div class="seg" role="group" aria-label="Kategori peringkat">
        <button
          v-for="tab in filterTabs"
          :key="tab.key"
          type="button"
          :aria-pressed="filter === tab.key"
          @click="filter = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
    </section>

    <div class="grid-main">
      <!-- PODIUM -->
      <section class="tile podium" aria-label="Tiga teratas">
        <div class="podium-row">
          <div
            v-for="p in podium"
            :key="p.place"
            class="seat"
            :class="[`p${p.place}`, { empty: !p.row, me: p.row && isMe(p.row) }]"
            :style="{ animationDelay: `${(3 - p.place) * 120}ms` }"
          >
            <template v-if="p.row">
              <Crown v-if="p.place === 1" class="crown" aria-hidden="true" />
              <span class="avatar" :style="{ '--h': hue(p.row.name) }">
                {{ initials(p.row.name) }}
                <span class="medal num">{{ p.place }}</span>
              </span>
              <b class="seat-name">{{ cleanName(p.row.name) }}</b>
              <span class="kind" :class="p.row.kind">
                <Store v-if="p.row.kind === 'culinary'" class="h-3 w-3" />
                {{ p.row.kind === "culinary" ? "UMKM" : "Rumah tangga" }}
              </span>
              <span class="seat-val num"><AnimatedNumber :value="p.row.total_l" :decimals="1" suffix=" L" /></span>
              <span class="tier-chip" :class="`t-${p.row.tier.key}`">{{ p.row.tier.icon }} {{ p.row.tier.label }}</span>
              <span v-if="p.row.rank_change !== 0" class="chg" :class="changeLabel(p.row.rank_change).cls" :title="changeLabel(p.row.rank_change).title">
                {{ changeLabel(p.row.rank_change).text }}
              </span>
            </template>
            <template v-else>
              <span class="avatar ghost">?</span>
              <b class="seat-name muted">Kursi kosong</b>
              <span class="seat-hint">Setor untuk merebutnya</span>
            </template>
            <div class="stand" :style="{ height: `${[0, 132, 100, 76][p.place]}px` }">
              <span class="num">{{ p.place }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- SIDE -->
      <aside class="side">
        <section v-if="canDeposit" class="tile me-card">
          <small class="me-tag">Posisi Anda</small>
          <template v-if="meRow">
            <div class="me-rank">
              <b class="num">#{{ meIndex + 1 }}</b>
              <div class="min-w-0">
                <span class="truncate block">{{ cleanName(meRow.name) }}</span>
                <small>{{ meRow.tier.icon }} {{ meRow.tier.label }} · <Flame class="inline h-3.5 w-3.5 text-[#F59E0B]" /> {{ meRow.credited_visits }} setoran</small>
              </div>
            </div>
            <div class="progress" role="progressbar" :aria-valuenow="Math.round(tierProgress)" aria-valuemin="0" aria-valuemax="100">
              <span :style="{ width: `${tierProgress}%` }"></span>
            </div>
            <p class="me-line">
              <template v-if="meRow.tier.next_at_l !== null">
                <b>{{ fmtL(meRow.tier.next_at_l - meRow.lifetime_l) }} L</b> lagi menuju {{ meRow.tier.next_label }}
              </template>
              <template v-else>Tingkat tertinggi tercapai. Luar biasa!</template>
            </p>
            <p class="me-line">
              <ArrowUpRight class="h-4 w-4 shrink-0 text-[#C6F432]" />
              <span v-if="meIndex > 0">
                Setor <b>{{ fmtL(gapToNext) }} L</b> lagi untuk menyalip {{ cleanName(filtered[meIndex - 1].name) }}.
              </span>
              <span v-else>Anda memimpin papan. Pertahankan!</span>
            </p>
          </template>
          <template v-else>
            <div class="me-rank"><b class="num">—</b><span>Belum masuk papan</span></div>
            <p class="me-line">Setoran pertama yang terkredit langsung menempatkan Anda di peringkat.</p>
          </template>
          <router-link to="/setor/baru" class="me-cta"><Plus class="h-4 w-4" /> Jadwalkan setoran</router-link>
        </section>

        <section v-else-if="!auth.isAuthenticated" class="tile me-card">
          <small class="me-tag">Bergabung</small>
          <div class="me-rank"><b class="num">#{{ summary.participants + 1 }}</b><span>bisa jadi Anda</span></div>
          <p class="me-line">Daftar sebagai rumah tangga atau UMKM, setor jelantah, dan kumpulkan Green Points.</p>
          <router-link to="/masuk" class="me-cta"><Plus class="h-4 w-4" /> Masuk &amp; mulai setor</router-link>
        </section>

        <section v-if="starRow" class="tile star" aria-labelledby="starT">
          <span class="star-spark" aria-hidden="true"><Sparkles class="h-5 w-5" /></span>
          <small id="starT" class="star-tag">Bintang minggu ini</small>
          <div class="star-body">
            <span class="avatar" :style="{ '--h': hue(starRow.name) }">{{ initials(starRow.name) }}</span>
            <div class="min-w-0">
              <b class="truncate block">{{ cleanName(starRow.name) }}</b>
              <small>Peringkat #{{ starRow.rank }} · {{ starRow.kind === "culinary" ? "UMKM" : "Rumah tangga" }}</small>
            </div>
          </div>
          <p class="star-note"><span class="star-gain num">+{{ fmtL(starRow.gain_7d) }} L</span> terkredit dalam 7 hari terakhir</p>
        </section>

        <section class="tile ladder" aria-labelledby="tierT">
          <h2 id="tierT">Tingkatan pahlawan</h2>
          <ol>
            <li v-for="t in tiers" :key="t.key" :class="`t-${t.key}`">
              <span class="ladder-ic">{{ t.icon }}</span>
              <div class="min-w-0">
                <b>{{ t.label }}</b>
                <small>{{ t.min_l === 0 ? "Setoran pertama" : `≥ ${t.min_l} L terkredit` }}</small>
              </div>
              <span class="ladder-n num">{{ tierCounts[t.key] || 0 }}</span>
            </li>
          </ol>
        </section>
      </aside>
    </div>

    <!-- FULL LIST -->
    <section class="tile list" aria-labelledby="listT">
      <div class="list-head">
        <h2 id="listT">Peringkat lengkap</h2>
        <span class="count">{{ filtered.length }} peserta</span>
      </div>

      <div v-if="!loading && filtered.length === 0" class="empty">
        Belum ada setoran terkredit pada kategori ini.
      </div>

      <ol v-else>
        <li
          v-for="(r, i) in filtered"
          :key="r.donor_id"
          class="row"
          :class="{ me: isMe(r), [`top${i + 1}`]: i < 3 }"
          :style="{ animationDelay: `${Math.min(i, 12) * 40}ms` }"
        >
          <span class="rank-col">
            <span class="rank num">{{ i + 1 }}</span>
            <span v-if="r.rank_change !== 0" class="chg xs" :class="changeLabel(r.rank_change).cls" :title="changeLabel(r.rank_change).title">
              {{ changeLabel(r.rank_change).text }}
            </span>
          </span>
          <span class="avatar sm" :style="{ '--h': hue(r.name) }">{{ initials(r.name) }}</span>
          <div class="who">
            <b>
              <span class="truncate">{{ cleanName(r.name) }}</span>
              <span v-if="r.kind === 'culinary'" class="kind culinary"><Store class="h-3 w-3" /> UMKM</span>
              <span v-if="isMe(r)" class="you">Anda</span>
            </b>
            <small>
              <span class="tier-chip sm" :class="`t-${r.tier.key}`">{{ r.tier.icon }} {{ r.tier.label }}</span>
              <span class="visits"><Flame class="h-3 w-3" /> {{ r.credited_visits }} setoran</span>
              <span v-if="r.gain_7d > 0" class="gain">+{{ fmtL(r.gain_7d) }} L minggu ini</span>
            </small>
          </div>
          <div class="bar" aria-hidden="true">
            <span :style="{ width: `${Math.max(6, (r.total_l / leaderL) * 100)}%` }"></span>
          </div>
          <div class="vals">
            <b class="num">{{ fmtL(r.total_l) }} L</b>
            <small class="num">{{ r.co2_saved_kg.toFixed(1) }} kg CO₂</small>
          </div>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.lb {
  color: var(--jk-ink);
  display: grid;
  gap: 16px;
}
.tile {
  background: var(--jk-tile);
  border: 1px solid var(--jk-tile-border);
  border-radius: 26px;
  padding: 22px;
  box-shadow: 0 10px 30px -18px rgba(11, 31, 28, 0.25);
}
.tile h2 {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

/* HERO */
.hero {
  position: relative;
  overflow: hidden;
  border-radius: 28px;
  padding: 26px;
  color: #f4f7f2;
  background:
    radial-gradient(120% 90% at 100% 0%, rgba(251, 191, 36, 0.28), transparent 55%),
    radial-gradient(80% 80% at 0% 100%, rgba(198, 244, 50, 0.14), transparent 60%),
    linear-gradient(135deg, #0f2e2a 0%, #123b35 55%, #0b2420 100%);
  box-shadow: 0 24px 48px -28px rgba(11, 31, 28, 0.7);
}
.hero-glow {
  position: absolute;
  inset: auto -60px -90px auto;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(251, 191, 36, 0.35), transparent 65%);
  filter: blur(8px);
  animation: breathe 6s ease-in-out infinite;
  pointer-events: none;
}
@keyframes breathe {
  50% { transform: scale(1.12); opacity: 0.7; }
}
.hero-top {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: #c6f432;
}
.live {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #c6f432;
  box-shadow: 0 0 0 0 rgba(198, 244, 50, 0.6);
  animation: ping 2s infinite;
}
@keyframes ping {
  70% { box-shadow: 0 0 0 8px rgba(198, 244, 50, 0); }
  100% { box-shadow: 0 0 0 0 rgba(198, 244, 50, 0); }
}
.hero h1 {
  margin-top: 8px;
  font-size: clamp(26px, 3.4vw, 38px);
  font-weight: 800;
  letter-spacing: -0.035em;
  line-height: 1.05;
  background: linear-gradient(90deg, #fff 0%, #fde68a 60%, #fbbf24 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.hero p {
  margin-top: 8px;
  max-width: 52ch;
  font-size: 13.5px;
  color: rgba(244, 247, 242, 0.72);
}
.hero-refresh {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  color: #fbbf24;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  cursor: pointer;
}
.hero-refresh:hover { background: rgba(255, 255, 255, 0.14); }
.stats {
  position: relative;
  margin-top: 20px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.stat {
  display: grid;
  gap: 2px;
  padding: 14px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.09);
  backdrop-filter: blur(6px);
}
.stat svg { color: #fbbf24; }
.stat b {
  margin-top: 4px;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #fff;
}
.stat small {
  font-size: 11.5px;
  color: rgba(244, 247, 242, 0.62);
}
.seg {
  position: relative;
  margin-top: 18px;
  display: inline-flex;
  padding: 4px;
  gap: 2px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.seg button {
  min-height: 34px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: rgba(244, 247, 242, 0.75);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}
.seg button[aria-pressed="true"] {
  background: #fbbf24;
  color: #0f2e2a;
}

.hero-actions {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex-shrink: 0;
}
.seg.period { margin-top: 0; }
.seg.period button { min-height: 32px; font-size: 12px; padding: 0 12px; }

/* RANK CHANGE */
.chg {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}
.chg.xs { padding: 0 5px; font-size: 9.5px; }
.chg.up { color: #15803d; background: rgba(34, 197, 94, 0.14); }
.chg.down { color: #b91c1c; background: rgba(239, 68, 68, 0.12); }
.chg.new { color: #0f2e2a; background: #c6f432; }
.chg.same { color: var(--jk-ink-3); background: var(--jk-tile-soft); }
:where(html.dark) .chg.up { color: #86efac; }
:where(html.dark) .chg.down { color: #fca5a5; }

/* STAR */
.star {
  position: relative;
  overflow: hidden;
  display: grid;
  align-content: start;
  gap: 10px;
  background:
    radial-gradient(120% 120% at 100% 0%, rgba(251, 191, 36, 0.22), transparent 55%),
    var(--jk-tile);
  border-color: rgba(245, 158, 11, 0.35);
}
.star-spark {
  position: absolute;
  top: 16px;
  right: 16px;
  color: #f59e0b;
  animation: twinkle 2.4s ease-in-out infinite;
}
@keyframes twinkle {
  50% { transform: scale(1.25) rotate(12deg); opacity: 0.6; }
}
.star-tag {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #d97706;
}
.star-body {
  display: flex;
  align-items: center;
  gap: 12px;
}
.star-body .avatar {
  width: 48px;
  height: 48px;
  font-size: 16px;
  flex-shrink: 0;
  box-shadow: 0 0 0 3px var(--jk-tile), 0 0 0 5px #fbbf24;
}
.star-body b { font-size: 15px; }
.star-body small { font-size: 11.5px; color: var(--jk-ink-3); }
.star-gain {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #15803d;
  white-space: nowrap;
}
:where(html.dark) .star-gain { color: #86efac; }
.star-note {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--jk-ink-3);
}
.gain { color: #15803d; font-weight: 700; }
:where(html.dark) .gain { color: #86efac; }
.rank-col {
  display: grid;
  justify-items: center;
  gap: 3px;
}

/* LAYOUT */
.grid-main {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 16px;
}
.side {
  display: grid;
  gap: 16px;
  align-content: start;
}

/* PODIUM */
.podium {
  padding: 30px 20px 0;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  background:
    radial-gradient(55% 60% at 50% 100%, rgba(251, 191, 36, 0.22), transparent 70%),
    var(--jk-tile);
}
.podium-row {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  align-items: end;
}
.seat {
  --metal-a: #e2e8f0;
  --metal-b: #94a3b8;
  position: relative;
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 5px;
  animation: seatIn 0.7s cubic-bezier(0.32, 0.72, 0, 1) both;
}
.seat.p1 { --metal-a: #fde68a; --metal-b: #f59e0b; }
.seat.p3 { --metal-a: #fdba74; --metal-b: #c2410c; }
@keyframes seatIn {
  from { opacity: 0; transform: translateY(18px); }
}
.crown {
  width: 30px;
  height: 30px;
  color: #f59e0b;
  fill: #fbbf24;
  filter: drop-shadow(0 4px 10px rgba(245, 158, 11, 0.55));
  animation: bob 2.6s ease-in-out infinite;
}
@keyframes bob {
  50% { transform: translateY(-5px) rotate(-4deg); }
}
.avatar {
  --h: 160;
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 20px;
  letter-spacing: -0.02em;
  color: #fff;
  background: linear-gradient(145deg, hsl(var(--h) 55% 46%), hsl(calc(var(--h) + 40) 60% 30%));
  box-shadow:
    0 0 0 4px var(--jk-tile),
    0 0 0 7px var(--metal-a, transparent),
    0 14px 26px -12px rgba(0, 0, 0, 0.45);
}
.seat .avatar {
  box-shadow:
    0 0 0 3px var(--jk-tile),
    0 0 0 6px var(--metal-b),
    0 16px 30px -12px rgba(0, 0, 0, 0.45);
}
.seat.p1 .avatar {
  width: 82px;
  height: 82px;
  font-size: 26px;
  box-shadow:
    0 0 0 3px var(--jk-tile),
    0 0 0 7px #fbbf24,
    0 0 34px 4px rgba(251, 191, 36, 0.45);
}
.avatar.ghost {
  background: transparent;
  color: var(--jk-ink-3);
  border: 2px dashed var(--jk-line-strong);
  box-shadow: none;
}
.medal {
  position: absolute;
  bottom: -6px;
  right: -6px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 800;
  color: #1f2937;
  background: linear-gradient(145deg, var(--metal-a), var(--metal-b));
  border: 2px solid var(--jk-tile);
}
.seat-name {
  margin-top: 8px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  line-height: 1.2;
}
.seat-name.muted { color: var(--jk-ink-3); }
.seat-hint { font-size: 11.5px; color: var(--jk-ink-3); }
.seat.me .seat-name::after { content: " · Anda"; color: #14b8a6; }
.seat-val {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.03em;
}
.seat.p1 .seat-val { font-size: 24px; color: #d97706; }
:where(html.dark) .seat.p1 .seat-val { color: #fbbf24; }
.stand {
  margin-top: 8px;
  width: 100%;
  border-radius: 18px 18px 0 0;
  display: grid;
  place-items: start center;
  padding-top: 8px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--metal-a) 75%, transparent), color-mix(in srgb, var(--metal-b) 18%, transparent));
  border-top: 3px solid var(--metal-b);
  transform-origin: bottom;
  animation: rise 0.9s cubic-bezier(0.32, 0.72, 0, 1) both;
  animation-delay: inherit;
}
.stand span {
  font-size: 34px;
  font-weight: 800;
  color: color-mix(in srgb, var(--metal-b) 70%, #1f2937);
  opacity: 0.55;
}
.seat.empty .stand { opacity: 0.45; }
@keyframes rise {
  from { transform: scaleY(0); }
}

/* CHIPS */
.kind {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--jk-ink-2);
  background: var(--jk-tile-soft);
  border: 1px solid var(--jk-line);
}
.kind.culinary {
  color: #9a3412;
  background: rgba(240, 138, 28, 0.12);
  border-color: rgba(240, 138, 28, 0.3);
}
:where(html.dark) .kind.culinary { color: #fdba74; }
.tier-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
.tier-chip.sm { padding: 1px 7px; font-size: 10.5px; }
.tier-chip.t-champion { background: rgba(245, 158, 11, 0.16); color: #b45309; }
.tier-chip.t-hero { background: rgba(34, 197, 94, 0.14); color: #15803d; }
.tier-chip.t-river { background: rgba(20, 184, 166, 0.14); color: #0f766e; }
.tier-chip.t-starter { background: rgba(132, 204, 22, 0.16); color: #4d7c0f; }
:where(html.dark) .tier-chip.t-champion { color: #fcd34d; }
:where(html.dark) .tier-chip.t-hero { color: #86efac; }
:where(html.dark) .tier-chip.t-river { color: #5eead4; }
:where(html.dark) .tier-chip.t-starter { color: #bef264; }

/* ME CARD */
.me-card {
  color: #f4f7f2;
  background: linear-gradient(150deg, #0f2e2a, #134e48);
  border-color: transparent;
  display: grid;
  gap: 12px;
}
.me-tag {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #c6f432;
}
.me-rank {
  display: flex;
  align-items: center;
  gap: 12px;
}
.me-rank > b {
  font-size: 42px;
  font-weight: 800;
  letter-spacing: -0.05em;
  color: #fbbf24;
  line-height: 1;
}
.me-rank span { font-weight: 700; }
.me-rank small { font-size: 12px; color: rgba(244, 247, 242, 0.7); }
.progress {
  height: 8px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}
.progress span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #c6f432, #fbbf24);
  transition: width 0.9s cubic-bezier(0.32, 0.72, 0, 1);
}
.me-line {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  font-size: 12.5px;
  line-height: 1.45;
  color: rgba(244, 247, 242, 0.82);
}
.me-line b { color: #fff; }
.me-cta {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  min-height: 42px;
  border-radius: 999px;
  font-weight: 800;
  font-size: 13.5px;
  color: #0f2e2a;
  background: #c6f432;
  transition: transform 0.15s;
}
.me-cta:hover { transform: translateY(-1px); }

/* LADDER */
.ladder ol {
  margin-top: 12px;
  display: grid;
  gap: 8px;
}
.ladder li {
  --c: #84cc16;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 16px;
  background: color-mix(in srgb, var(--c) 9%, transparent);
  border: 1px solid color-mix(in srgb, var(--c) 22%, transparent);
}
.ladder li.t-champion { --c: #f59e0b; }
.ladder li.t-hero { --c: #22c55e; }
.ladder li.t-river { --c: #14b8a6; }
.ladder-ic { font-size: 20px; }
.ladder b { display: block; font-size: 13.5px; }
.ladder small { font-size: 11.5px; color: var(--jk-ink-3); }
.ladder-n {
  margin-left: auto;
  min-width: 28px;
  height: 28px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 13px;
  background: var(--jk-tile);
  border: 1px solid var(--jk-line);
}

/* LIST */
.list-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.count {
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: var(--jk-pill-bg);
  border: 1px solid var(--jk-line);
}
.empty {
  margin-top: 16px;
  padding: 32px;
  text-align: center;
  font-size: 13px;
  color: var(--jk-ink-3);
  border: 1px dashed var(--jk-line-strong);
  border-radius: 18px;
}
.list ol {
  margin-top: 12px;
  display: grid;
  gap: 6px;
}
.row {
  display: grid;
  grid-template-columns: 40px 40px minmax(0, 1.4fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 18px;
  border: 1px solid transparent;
  transition: background 0.2s, border-color 0.2s, transform 0.2s;
  animation: rowIn 0.5s cubic-bezier(0.32, 0.72, 0, 1) both;
}
.row:hover {
  background: var(--jk-tile-soft);
  transform: translateX(2px);
}
@keyframes rowIn {
  from { opacity: 0; transform: translateY(8px); }
}
.row.me {
  background: rgba(198, 244, 50, 0.12);
  border-color: rgba(132, 204, 22, 0.4);
}
.rank {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 13px;
  color: var(--jk-ink-2);
  background: var(--jk-tile-soft);
}
.row.top1 .rank { background: linear-gradient(145deg, #fde68a, #f59e0b); color: #422006; }
.row.top2 .rank { background: linear-gradient(145deg, #e2e8f0, #94a3b8); color: #1f2937; }
.row.top3 .rank { background: linear-gradient(145deg, #fdba74, #c2410c); color: #fff; }
.avatar.sm {
  width: 38px;
  height: 38px;
  font-size: 13px;
  box-shadow: none;
}
.who { min-width: 0; display: grid; gap: 4px; }
.who b {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  min-width: 0;
}
.who small {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--jk-ink-3);
}
.visits { display: inline-flex; align-items: center; gap: 3px; }
.visits svg { color: #f08a1c; }
.you {
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  color: #0f2e2a;
  background: #c6f432;
}
.bar {
  height: 8px;
  border-radius: 99px;
  background: var(--jk-tile-soft);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #fbbf24, #f08a1c);
  transform-origin: left;
  animation: grow 1s cubic-bezier(0.32, 0.72, 0, 1) both;
  animation-delay: inherit;
}
.row.top1 .bar span { background: linear-gradient(90deg, #fde047, #f59e0b); }
@keyframes grow {
  from { transform: scaleX(0); }
}
.vals {
  display: grid;
  justify-items: end;
  gap: 2px;
}
.vals b { font-size: 15px; font-weight: 800; }
.vals small { font-size: 11px; color: var(--jk-ink-3); }

@media (prefers-reduced-motion: reduce) {
  .seat, .stand, .row, .bar span, .crown, .hero-glow, .live { animation: none !important; }
}
@media (max-width: 1100px) {
  .grid-main { grid-template-columns: 1fr; }
  .side { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
}
@media (max-width: 640px) {
  .hero { padding: 20px; }
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stat b { font-size: 19px; }
  .seg { display: flex; }
  .seg button { flex: 1; padding: 0 6px; font-size: 12px; white-space: nowrap; }
  .podium { padding: 24px 10px 0; }
  .podium-row { gap: 6px; }
  .avatar { width: 52px; height: 52px; font-size: 16px; }
  .seat.p1 .avatar { width: 64px; height: 64px; font-size: 20px; }
  .seat-name { font-size: 12.5px; }
  .seat-val { font-size: 16px; }
  .seat.p1 .seat-val { font-size: 19px; }
  .seat .tier-chip { display: none; }
  .row { grid-template-columns: 34px 36px minmax(0, 1fr) auto; gap: 10px; }
  .hero-top { flex-direction: column; }
  .hero-actions { order: -1; justify-content: space-between; }
  .bar { display: none; }
}
</style>
