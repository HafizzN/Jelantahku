<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import { Plus, RefreshCw } from "lucide-vue-next";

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
  co2_saved_kg: number;
  tier: Tier;
}
interface Summary {
  period: "all" | "30d";
  participants: number;
  total_l: number;
  deposits: number;
  star: { donor_id: string; name: string; gain_7d: number } | null;
}

const auth = useAuthStore();
const ui = useUiStore();

const items = ref<Row[]>([]);
const tiers = ref<{ key: string; label: string; min_l: number }[]>([]);
const summary = ref<Summary | null>(null);
const loading = ref(true);
const period = ref<"all" | "30d">("all");
const kind = ref<"all" | "household" | "culinary">("all");
const selected = ref<string | null>(null);

const periodTabs = [
  { key: "all", label: "Sepanjang waktu" },
  { key: "30d", label: "30 hari terakhir" },
] as const;
const kindTabs = [
  { key: "all", label: "Semua" },
  { key: "household", label: "Rumah tangga" },
  { key: "culinary", label: "UMKM" },
] as const;

const cleanName = (n: string) => String(n || "").replace(/\s*\(.*\)\s*$/, "") || "Penyetor";
/** Nama pendek untuk label di bawah gelas: kata-kata awal sampai ±12 huruf. */
function shortName(n: string) {
  const words = cleanName(n).split(/\s+/);
  let out = words[0];
  for (const w of words.slice(1)) {
    if ((out + " " + w).length > 12) break;
    out += " " + w;
  }
  return out;
}
const fmtL = (v: number) =>
  Number(v || 0).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const rows = computed(() => {
  const q = ui.searchQuery.trim().toLowerCase();
  return items.value.filter(
    (r) => (kind.value === "all" || r.kind === kind.value) && (!q || r.name.toLowerCase().includes(q))
  );
});

// ---- Meja ukur: satu gelas ukur per penyetor ----
const tubes = computed(() => rows.value.slice(0, 10));
/** Skala sumbu: kelipatan 25 L di atas pemimpin, minimal 25 L. */
const scaleMax = computed(() => Math.max(25, Math.ceil(((tubes.value[0]?.total_l || 0) * 1.08) / 25) * 25));
const axis = computed(() => {
  const step = scaleMax.value <= 50 ? 10 : scaleMax.value <= 125 ? 25 : 50;
  const marks: number[] = [];
  for (let v = step; v < scaleMax.value; v += step) marks.push(v);
  return marks;
});
const pct = (l: number) => Math.min(100, (l / scaleMax.value) * 100);
const tierLines = computed(() =>
  tiers.value.filter((t) => t.min_l > 0 && pct(t.min_l) > 7 && pct(t.min_l) < 96)
);

const isMe = (r: Row) =>
  !!auth.actor && (r.donor_id === auth.actor.personal_donor_id || r.donor_id === auth.actor.culinary_donor_id);
const canDeposit = computed(() => auth.is("household") || auth.is("umkm"));
const meIndex = computed(() => rows.value.findIndex(isMe));
const me = computed(() => (meIndex.value >= 0 ? rows.value[meIndex.value] : null));
const ahead = computed(() => (meIndex.value > 0 ? rows.value[meIndex.value - 1] : null));

const leader = computed(() => rows.value[0] || null);
const star = computed(() => items.value.find((r) => r.donor_id === summary.value?.star?.donor_id) || null);

function trend(c: number | null) {
  if (c === null) return { cls: "new", text: "baru", label: "Baru masuk peringkat minggu ini" };
  if (c > 0) return { cls: "up", text: `▲ ${c}`, label: `Naik ${c} peringkat dalam 7 hari` };
  if (c < 0) return { cls: "down", text: `▼ ${-c}`, label: `Turun ${-c} peringkat dalam 7 hari` };
  return { cls: "same", text: "", label: "Peringkat tetap" };
}

async function pick(id: string) {
  selected.value = selected.value === id ? null : id;
  if (!selected.value) return;
  await nextTick();
  document.getElementById(`row-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function load() {
  loading.value = true;
  try {
    const res = await apiFetch<{ leaderboard: Row[]; tiers: any[]; summary: Summary }>(
      `/leaderboard?period=${period.value}`
    );
    items.value = res.leaderboard || [];
    tiers.value = res.tiers || [];
    summary.value = res.summary;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(period, load);
</script>

<template>
  <div class="lb">
    <header class="head">
      <div class="head-text">
        <h1>Peringkat penyetor jelantah</h1>
        <p v-if="summary && leader" class="lede">
          <b class="num">{{ fmtL(summary.total_l) }} liter</b> sudah diukur kurir dari
          {{ summary.participants }} penyetor{{ period === "30d" ? " dalam 30 hari terakhir" : "" }}.
          {{ cleanName(leader.name) }} memimpin dengan <b class="num">{{ fmtL(leader.total_l) }} L</b>.
          <template v-if="star">
            Minggu ini {{ cleanName(star.name) }} menambah <b class="num">{{ fmtL(star.gain_7d) }} L</b>, terbanyak dari semua.
          </template>
        </p>
        <p v-else-if="!loading" class="lede">Belum ada setoran yang terkredit pada periode ini.</p>
      </div>

      <div class="controls">
        <div class="seg" role="group" aria-label="Periode">
          <button v-for="t in periodTabs" :key="t.key" type="button" :aria-pressed="period === t.key" @click="period = t.key">
            {{ t.label }}
          </button>
        </div>
        <div class="seg" role="group" aria-label="Jenis penyetor">
          <button v-for="t in kindTabs" :key="t.key" type="button" :aria-pressed="kind === t.key" @click="kind = t.key">
            {{ t.label }}
          </button>
        </div>
        <button type="button" class="refresh" :disabled="loading" aria-label="Muat ulang peringkat" @click="load">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
        </button>
      </div>
    </header>

    <!-- Meja ukur: satu gelas ukur per penyetor, diisi sesuai liter terkredit -->
    <figure class="bench" :aria-label="`Liter terkredit sepuluh penyetor teratas, skala 0 sampai ${scaleMax} liter`">
      <div class="plot">
        <div class="axis" aria-hidden="true">
          <span v-for="m in axis" :key="m" :style="{ bottom: `${pct(m)}%` }">{{ m }} L</span>
        </div>
        <div class="grid" aria-hidden="true">
          <i v-for="m in axis" :key="m" :style="{ bottom: `${pct(m)}%` }"></i>
          <span v-for="t in tierLines" :key="t.key" class="tierline" :style="{ bottom: `${pct(t.min_l)}%` }">
            <em>{{ t.label }} {{ t.min_l }} L</em>
          </span>
        </div>

        <div :key="`${period}-${kind}`" class="tubes">
          <button
            v-for="(r, i) in tubes"
            :key="r.donor_id"
            type="button"
            class="tube-col"
            :class="{ me: isMe(r), sel: selected === r.donor_id, lead: i === 0 }"
            :style="{ '--lvl': `${pct(r.total_l)}%`, '--d': `${i * 70}ms` }"
            :aria-label="`Peringkat ${i + 1}, ${cleanName(r.name)}, ${fmtL(r.total_l)} liter`"
            @click="pick(r.donor_id)"
          >
            <span class="glass">
              <span class="tube"><span class="oil"></span></span>
              <span class="reading num">
                <span class="r-full">{{ fmtL(r.total_l) }}</span><span class="r-short">{{ Math.round(r.total_l) }}</span>
              </span>
            </span>
            <span class="base num">{{ i + 1 }}</span>
            <span class="who" :title="cleanName(r.name)">{{ shortName(r.name) }}</span>
          </button>
          <p v-if="!loading && !tubes.length" class="empty-bench">
            Gelas ukur masih kosong. Setoran terkredit pertama akan mengisinya.
          </p>
        </div>
      </div>
      <figcaption v-if="tierLines.length" class="tier-legend">
        Garis putus-putus menandai batas tingkat:
        {{ tierLines.map((t) => `${t.label} ${t.min_l} L`).join(", ") }}.
      </figcaption>
    </figure>

    <!-- Posisi Anda -->
    <section v-if="canDeposit || !auth.isAuthenticated" class="mine" aria-label="Posisi Anda">
      <template v-if="me">
        <b class="mine-rank num">#{{ meIndex + 1 }}</b>
        <div class="mine-text">
          <p>
            Anda {{ fmtL(me.total_l) }} L dari {{ me.credited_visits }} setoran.
            <template v-if="ahead">
              Butuh <b class="num">{{ fmtL(ahead.total_l - me.total_l + 0.25) }} L</b> lagi untuk menyalip {{ cleanName(ahead.name) }}.
            </template>
            <template v-else>Belum ada yang menyalip Anda.</template>
          </p>
          <p v-if="me.tier.next_at_l !== null" class="mine-sub">
            {{ fmtL(me.tier.next_at_l - me.lifetime_l) }} L lagi untuk naik dari {{ me.tier.label }} ke {{ me.tier.next_label }}.
          </p>
          <p v-else class="mine-sub">Anda sudah di tingkat tertinggi, {{ me.tier.label }}.</p>
        </div>
      </template>
      <template v-else-if="canDeposit">
        <b class="mine-rank num">–</b>
        <p class="mine-text">Nama Anda muncul di sini setelah setoran pertama diukur kurir.</p>
      </template>
      <template v-else>
        <b class="mine-rank num">?</b>
        <p class="mine-text">Masuk sebagai rumah tangga atau UMKM untuk ikut peringkat.</p>
      </template>
      <router-link :to="auth.isAuthenticated ? '/setor/baru' : '/masuk'" class="mine-cta">
        <Plus class="h-4 w-4" /> {{ auth.isAuthenticated ? "Jadwalkan setoran" : "Masuk" }}
      </router-link>
    </section>

    <!-- Catatan lengkap -->
    <section class="log" aria-labelledby="logT">
      <h2 id="logT">Semua penyetor</h2>
      <table v-if="rows.length">
        <thead>
          <tr>
            <th scope="col" class="c-rank">#</th>
            <th scope="col">Penyetor</th>
            <th scope="col" class="c-tier">Tingkat</th>
            <th scope="col" class="c-num c-visits">Setoran</th>
            <th scope="col" class="c-num c-week">7 hari</th>
            <th scope="col" class="c-num">Liter</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(r, i) in rows"
            :id="`row-${r.donor_id}`"
            :key="r.donor_id"
            :class="{ me: isMe(r), sel: selected === r.donor_id }"
          >
            <td class="c-rank">
              <span class="num">{{ i + 1 }}</span>
              <small
                v-if="trend(r.rank_change).text"
                class="trend"
                :class="trend(r.rank_change).cls"
                :title="trend(r.rank_change).label"
              >{{ trend(r.rank_change).text }}</small>
            </td>
            <td class="c-who">
              <b>{{ cleanName(r.name) }}</b>
              <span v-if="isMe(r)" class="you">Anda</span>
              <small>{{ r.kind === "culinary" ? "UMKM kuliner" : "Rumah tangga" }}</small>
            </td>
            <td class="c-tier"><span class="tier" :class="`t-${r.tier.key}`">{{ r.tier.label }}</span></td>
            <td class="c-num c-visits num">{{ r.credited_visits }}</td>
            <td class="c-num c-week num">{{ r.gain_7d > 0 ? `+${fmtL(r.gain_7d)}` : "" }}</td>
            <td class="c-num c-l num"><b>{{ fmtL(r.total_l) }}</b></td>
          </tr>
        </tbody>
      </table>
      <p v-else-if="!loading" class="empty">Tidak ada penyetor yang cocok dengan filter ini.</p>
    </section>
  </div>
</template>

<style scoped>
.lb {
  --oil-hi: #f6c453;
  --oil: #e8a317;
  --oil-lo: #b86e00;
  --glass: rgba(15, 46, 42, 0.18);
  --glass-fill: rgba(15, 46, 42, 0.035);
  --tick: rgba(15, 46, 42, 0.3);
  --h: 300px;
  color: var(--jk-ink);
  display: grid;
  gap: 22px;
}
:where(html.dark) .lb {
  --glass: rgba(220, 240, 232, 0.24);
  --glass-fill: rgba(220, 240, 232, 0.04);
  --tick: rgba(220, 240, 232, 0.36);
}

/* HEAD */
.head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 18px 28px;
}
.head-text { max-width: 62ch; }
h1 {
  font-size: clamp(30px, 4.2vw, 48px);
  font-weight: 800;
  letter-spacing: -0.045em;
  line-height: 0.98;
}
.lede {
  margin-top: 12px;
  font-size: 15px;
  line-height: 1.55;
  color: var(--jk-ink-2);
}
.lede b { color: var(--jk-ink); font-weight: 800; }
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 12px;
  background: var(--jk-tile-soft);
  border: 1px solid var(--jk-line);
}
.seg button {
  min-height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--jk-ink-2);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.seg button[aria-pressed="true"] {
  background: #0f2e2a;
  color: #f6f8f3;
}
:where(html.dark) .seg button[aria-pressed="true"] { background: var(--oil); color: #1d1300; }
.refresh {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  border: 1px solid var(--jk-line);
  background: var(--jk-tile-soft);
  color: var(--jk-ink-2);
  cursor: pointer;
}
.seg button:focus-visible,
.refresh:focus-visible,
.tube-col:focus-visible,
.mine-cta:focus-visible {
  outline: 2px solid var(--oil);
  outline-offset: 2px;
}

/* BENCH */
.bench {
  margin: 0;
  padding: 10px 22px 18px 14px;
  border-radius: 22px;
  background: var(--jk-tile);
  border: 1px solid var(--jk-tile-border);
}
.plot {
  position: relative;
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr) var(--gutter);
  --gutter: 112px;
}
.axis {
  position: relative;
  height: var(--h);
  margin-top: 30px;
}
.axis span {
  position: absolute;
  right: 10px;
  transform: translateY(50%);
  font-size: 11px;
  font-weight: 600;
  color: var(--jk-ink-3);
  font-variant-numeric: tabular-nums;
}
.grid {
  position: absolute;
  left: 46px;
  right: 0;
  top: 30px;
  height: var(--h);
  pointer-events: none;
}
.grid i {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px solid var(--jk-line);
}
.tierline {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1.5px dashed color-mix(in srgb, var(--oil-lo) 55%, transparent);
}
.tierline em {
  position: absolute;
  right: 0;
  width: calc(var(--gutter) - 12px);
  bottom: 3px;
  line-height: 1.2;
  text-align: right;
  font-style: normal;
  font-size: 11px;
  font-weight: 700;
  color: var(--oil-lo);
}
:where(html.dark) .tierline em { color: var(--oil-hi); }

.tubes {
  position: relative;
  display: flex;
  gap: clamp(6px, 1.6vw, 22px);
  overflow-x: auto;
  scrollbar-width: none;
}
.tubes::-webkit-scrollbar { display: none; }
.tube-col {
  flex: 1 1 0;
  min-width: 44px;
  max-width: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 30px 0 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.glass {
  position: relative;
  width: 100%;
  height: var(--h);
  display: flex;
  justify-content: center;
}
.tube {
  position: relative;
  width: min(46px, 72%);
  height: 100%;
  border: 2px solid var(--glass);
  border-top: 0;
  border-radius: 0 0 16px 16px;
  background:
    repeating-linear-gradient(to top, transparent 0 14px, var(--tick) 14px 15px) left bottom / 34% 100% no-repeat,
    var(--glass-fill);
  overflow: hidden;
  transition: border-color 0.2s;
}
/* bibir gelas */
.tube::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--glass);
  z-index: 2;
}
.oil {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--lvl);
  background: linear-gradient(90deg, var(--oil-lo) 0%, var(--oil) 30%, var(--oil-hi) 55%, var(--oil) 80%, var(--oil-lo) 100%);
  transform-origin: bottom;
  animation: pour 1.2s cubic-bezier(0.25, 0.8, 0.25, 1) both;
  animation-delay: var(--d);
}
/* meniskus */
.oil::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: -4px;
  height: 8px;
  border-radius: 50%;
  background: radial-gradient(ellipse at 50% 70%, #fbd77a, var(--oil) 75%);
}
@keyframes pour {
  from { transform: scaleY(0); }
}
.reading {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(var(--lvl) + 8px);
  text-align: center;
  font-size: 12px;
  font-weight: 800;
  color: var(--jk-ink-2);
  animation: show 0.4s ease both;
  animation-delay: calc(var(--d) + 1s);
}
@keyframes show {
  from { opacity: 0; }
}
.base {
  margin-top: 8px;
  font-size: 15px;
  font-weight: 800;
  color: var(--jk-ink-2);
}
.who {
  margin-top: 2px;
  width: 100%;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--jk-ink-3);
  text-align: center;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.tube-col.lead .base { color: var(--oil-lo); }
.tube-col.lead .reading { color: var(--jk-ink); font-size: 14px; }
:where(html.dark) .tube-col.lead .base { color: var(--oil-hi); }
.tube-col.me .who { color: var(--jk-ink); font-weight: 800; }
.tube-col.me .base::after {
  content: "";
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-left: 5px;
  border-radius: 50%;
  background: #84cc16;
  vertical-align: middle;
}
.tube-col:hover .tube,
.tube-col.sel .tube { border-color: var(--oil-lo); }
.tube-col.sel .who { color: var(--jk-ink); }
.empty-bench {
  margin: 120px auto 0;
  max-width: 34ch;
  text-align: center;
  font-size: 13px;
  color: var(--jk-ink-3);
}

/* MINE */
.mine {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 18px;
  padding: 18px 22px;
  border-radius: 22px;
  background: #0f2e2a;
  color: #eef4ef;
}
.mine-rank {
  font-size: 44px;
  font-weight: 800;
  letter-spacing: -0.05em;
  line-height: 1;
  color: var(--oil-hi);
}
.mine-text { font-size: 14.5px; line-height: 1.5; }
.mine-text b { color: #fff; }
.mine-sub { margin-top: 2px; font-size: 13px; color: rgba(238, 244, 239, 0.66); }
.mine-cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 42px;
  padding: 0 18px;
  border-radius: 12px;
  font-weight: 800;
  font-size: 13.5px;
  color: #0f2e2a;
  background: #c6f432;
  white-space: nowrap;
}

/* LOG */
.log h2 {
  margin-bottom: 8px;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.03em;
}
.log table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.log th {
  padding: 10px 12px;
  text-align: left;
  font-size: 12px;
  font-weight: 700;
  color: var(--jk-ink-3);
  border-bottom: 1.5px solid var(--jk-line-strong);
}
.log td {
  padding: 12px;
  border-bottom: 1px solid var(--jk-line);
  vertical-align: middle;
}
.log tbody tr { transition: background 0.25s; }
.log tbody tr.me { background: rgba(198, 244, 50, 0.14); }
.log tbody tr.sel { background: color-mix(in srgb, var(--oil) 18%, transparent); }
.log th.c-num,
.log td.c-num { text-align: right; white-space: nowrap; }
.c-rank { width: 70px; white-space: nowrap; }
.c-rank .num { font-weight: 800; }
.c-l b { font-size: 15px; font-weight: 800; }
td.c-week { color: #15803d; font-weight: 700; }
:where(html.dark) td.c-week { color: #86efac; }
.c-who b { font-weight: 700; }
.c-who small {
  display: block;
  font-size: 12px;
  color: var(--jk-ink-3);
}
.you {
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 800;
  color: #0f2e2a;
  background: #c6f432;
}
.trend {
  margin-left: 6px;
  font-size: 11px;
  font-weight: 800;
}
.trend.up { color: #15803d; }
.trend.down { color: #b91c1c; }
.trend.new { color: var(--oil-lo); }
:where(html.dark) .trend.up { color: #86efac; }
:where(html.dark) .trend.down { color: #fca5a5; }
:where(html.dark) .trend.new { color: var(--oil-hi); }
.tier {
  position: relative;
  padding-left: 11px;
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
}
.tier::before {
  content: "";
  position: absolute;
  left: 0;
  top: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  transform: translateY(-50%);
  background: currentColor;
}
.t-champion { color: var(--oil-lo); }
.t-hero { color: #15803d; }
.t-river { color: #0f766e; }
.t-starter { color: var(--jk-ink-3); }
:where(html.dark) .t-champion { color: var(--oil-hi); }
:where(html.dark) .t-hero { color: #86efac; }
:where(html.dark) .t-river { color: #5eead4; }
.empty {
  padding: 28px 0;
  font-size: 14px;
  color: var(--jk-ink-3);
}

.r-short,
.tier-legend { display: none; }

@media (prefers-reduced-motion: reduce) {
  .oil,
  .reading { animation: none; }
}
@media (max-width: 760px) {
  .lb { --h: 220px; }
  .tube-col { min-width: 48px; }
  .plot { --gutter: 64px; }
  .tierline em { font-size: 10px; }
  .mine { grid-template-columns: auto minmax(0, 1fr); }
  .mine-cta { grid-column: 1 / -1; justify-content: center; }
  .c-tier,
  .c-visits { display: none; }
}
@media (max-width: 480px) {
  .bench { padding: 6px 12px 14px 4px; }
  .plot { grid-template-columns: 38px minmax(0, 1fr) var(--gutter); }
  .grid { left: 38px; }
  .c-week { display: none; }
  .plot { --gutter: 0px; }
  .tierline em,
  .who,
  .r-full { display: none; }
  .r-short { display: inline; }
  .tube-col { min-width: 24px; }
  .tubes { gap: 4px; }
  .reading { font-size: 10.5px; }
  .tier-legend {
    display: block;
    margin: 12px 0 0 6px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--jk-ink-3);
  }
  .log td,
  .log th { padding: 10px 6px; }
}
</style>
