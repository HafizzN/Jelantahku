<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../stores/auth";
import { useUiStore } from "../stores/ui";
import {
  Trophy,
  Award,
  ArrowUpRight,
  Plus,
  Flame,
  RefreshCw,
} from "lucide-vue-next";

const auth = useAuthStore();
const ui = useUiStore();

const items = ref<any[]>([]);
const filter = ref<"all" | "household" | "culinary">("all");
const loading = ref(true);

const filterTabs: Array<{ key: "all" | "household" | "culinary"; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "household", label: "Rumah tangga" },
  { key: "culinary", label: "Usaha kuliner" },
];

const iconSet = ["/icons/old-people.png", "/icons/canned-food.png", "/icons/groceries.png", "/icons/donation.png", "/icons/economy.png"];
function iconForRow(row: any, idx: number) {
  if (row.kind === "culinary") return idx % 2 === 0 ? "/icons/canned-food.png" : "/icons/groceries.png";
  return iconSet[idx % iconSet.length];
}

function isMe(row: any) {
  if (!auth.actor) return false;
  return row.donor_id === auth.actor.personal_donor_id || row.donor_id === auth.actor.culinary_donor_id;
}

const filtered = computed(() => {
  const q = ui.searchQuery.trim().toLowerCase();
  return items.value.filter((i) => {
    if (filter.value !== "all" && i.kind !== filter.value) return false;
    if (q && !String(i.name || "").toLowerCase().includes(q)) return false;
    return true;
  });
});

const podiumOrder = computed(() => {
  const top = filtered.value.slice(0, 3);
  // Display order: #2 (index 1), #1 (index 0), #3 (index 2)
  return [1, 0, 2]
    .filter((i) => top[i])
    .map((i) => ({ rankIdx: i, row: top[i] }));
});

const maxLiters = computed(() => Math.max(...filtered.value.map((i) => Number(i.total_l || 0)), 1));

const meIndex = computed(() => filtered.value.findIndex((r) => isMe(r)));
const meRow = computed(() => (meIndex.value >= 0 ? filtered.value[meIndex.value] : null));
const gapToNext = computed(() => {
  if (meIndex.value <= 0 || !meRow.value) return 0;
  const above = filtered.value[meIndex.value - 1];
  return Math.max(0, Number(above.total_l || 0) - Number(meRow.value.total_l || 0));
});

function fmtLiter(val: number) {
  return Number(val || 0).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

async function loadLeaderboard() {
  loading.value = true;
  try {
    const res = await apiFetch<{ leaderboard: any[] }>("/leaderboard");
    items.value = res.leaderboard || [];
  } finally {
    loading.value = false;
  }
}

onMounted(loadLeaderboard);
</script>

<template>
  <div class="pg-leaderboard">
    <!-- CONTROLS -->
    <div class="lb-controls">
      <div class="seg" role="group" aria-label="Kategori">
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

      <div class="flex items-center gap-2">
        <span class="pill"><span class="sq"></span>Pilot Kota Padang · Live</span>
        <button type="button" class="pill cursor-pointer" title="Segarkan peringkat" @click="loadLeaderboard">
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': loading }" />
        </button>
      </div>
    </div>

    <!-- PODIUM + SIDEBAR STACK -->
    <div class="lb-grid mt-4">
      <!-- LEFT: OLYMPIC 2 - 1 - 3 PODIUM -->
      <section class="podium" aria-label="Tiga teratas">
        <div v-if="podiumOrder.length === 0" class="py-16 text-center text-sm text-[var(--jk-ink-3)]">
          Belum ada kontributor pada kategori ini.
        </div>

        <div v-else class="podium-row">
          <div
            v-for="p in podiumOrder"
            :key="p.row.donor_id"
            class="podium-card"
            :class="[`p${p.rankIdx + 1}`, { me: isMe(p.row) }]"
          >
            <span v-if="p.rankIdx === 0" class="crown" aria-hidden="true">
              <Trophy class="h-6 w-6" />
            </span>

            <span class="pod-av">
              <img :src="iconForRow(p.row, p.rankIdx)" alt="" />
            </span>

            <b class="pod-name truncate max-w-full px-1">{{ p.row.name }}</b>
            <small class="pod-area">{{ p.row.kind === "culinary" ? "UMKM Kuliner" : "Rumah Tangga" }}</small>
            <span class="pod-val num">{{ fmtLiter(p.row.total_l) }} L</span>

            <div class="pod-base" :style="{ height: `${[148, 112, 86][p.rankIdx]}px` }">
              <span>{{ p.rankIdx + 1 }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- RIGHT SIDEBAR CARDS -->
      <aside class="lb-side">
        <section v-if="meRow" class="tile me-card">
          <small class="me-tag">Posisi Anda</small>
          <div class="me-rank">
            <b class="num">#{{ meIndex + 1 }}</b>
            <span class="truncate">{{ meRow.name }}</span>
          </div>
          <div class="me-stats">
            <div>
              <small>Liter Terkredit</small>
              <b class="num">{{ fmtLiter(meRow.total_l) }} L</b>
            </div>
            <div>
              <small>Setoran</small>
              <b class="num"><Flame class="h-4 w-4 text-[#F59E0B]" /> {{ meRow.credited_visits }}×</b>
            </div>
          </div>
          <p v-if="meIndex > 0" class="me-gap">
            <ArrowUpRight class="h-4 w-4 shrink-0 text-[#C6F432]" />
            <span>
              Setor <b>{{ fmtLiter(gapToNext) }} L</b> lagi untuk menyalip {{ filtered[meIndex - 1]?.name }}.
            </span>
          </p>
          <p v-else class="me-gap">
            <Trophy class="h-4 w-4 shrink-0 text-[#C6F432]" />
            <span>Anda memimpin peringkat teratas. Pertahankan!</span>
          </p>
          <router-link to="/setor/baru" class="me-cta">
            <Plus class="h-4 w-4" /> Jadwalkan setoran
          </router-link>
        </section>

        <section v-else class="tile me-card">
          <small class="me-tag">Komunitas Kota Padang</small>
          <div class="me-rank">
            <b class="num">#1</b>
            <span class="truncate">{{ filtered[0]?.name || "Pilot JelantahKu" }}</span>
          </div>
          <p class="me-gap">
            Setor minyak jelantah rumah tangga atau UMKM Anda secara berkala untuk naik peringkat dan meraih bonus Green Points.
          </p>
          <router-link :to="auth.isAuthenticated ? '/setor/baru' : '/masuk'" class="me-cta">
            <Plus class="h-4 w-4" /> {{ auth.isAuthenticated ? "Jadwalkan setoran" : "Masuk & Mulai Setor" }}
          </router-link>
        </section>

        <section class="tile prize">
          <img src="/icons/gift.png" alt="" class="h-14 w-14 shrink-0 object-contain" />
          <div>
            <b class="block text-sm font-extrabold text-[var(--jk-ink)]">Apresiasi &amp; Tier Sirkular</b>
            <small class="mt-0.5 block text-xs leading-relaxed text-[var(--jk-ink-3)]">
              Kontributor aktif memperoleh lencana Green Badge (Juara Biofuel ≥ 50 L, Pahlawan Sirkular ≥ 20 L) &amp; prioritas penjemputan.
            </small>
          </div>
        </section>
      </aside>
    </div>

    <!-- FULL RANKED LIST -->
    <section class="tile lb-list mt-5" aria-labelledby="lbT">
      <div class="flex items-center justify-between gap-2">
        <h2 id="lbT">Peringkat lengkap</h2>
        <span class="pill">{{ filtered.length }} peserta</span>
      </div>

      <div v-if="filtered.length === 0" class="mt-4 rounded-2xl border border-dashed border-[var(--jk-line-strong)] p-8 text-center text-xs text-[var(--jk-ink-3)]">
        Belum ada data peringkat tercatat saat ini.
      </div>

      <ol v-else>
        <li
          v-for="(r, i) in filtered"
          :key="r.donor_id"
          class="lb-row"
          :class="{ me: isMe(r), top: i < 3 }"
          :style="{ animationDelay: `${i * 35}ms` }"
        >
          <span class="lb-rank num">{{ i + 1 }}</span>

          <span class="lb-av">
            <img :src="iconForRow(r, i)" alt="" />
          </span>

          <div class="lb-who min-w-0">
            <b class="truncate">
              <span class="truncate">{{ r.name }}</span>
              <span v-if="r.kind === 'culinary'" class="lb-badge" title="UMKM Kuliner">
                <Award class="h-3.5 w-3.5" />
              </span>
              <span v-if="isMe(r)" class="lb-you">Anda</span>
            </b>
            <small>
              {{ r.tier?.icon }} {{ r.tier?.label }} · <Flame class="h-3 w-3 text-[#F08A1C]" /> {{ r.credited_visits }} setoran
            </small>
          </div>

          <div class="lb-bar" aria-hidden="true">
            <span :style="{ width: `${Math.max(8, (Number(r.total_l || 0) / maxLiters) * 100)}%` }"></span>
          </div>

          <span class="lb-val num">{{ fmtLiter(r.total_l) }} L</span>

          <span class="lb-co2 num">{{ Number(r.co2_saved_kg || 0).toFixed(1) }} kg</span>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.pg-leaderboard {
  color: var(--jk-ink);
}

.tile {
  background: var(--jk-tile);
  border: 1px solid var(--jk-tile-border);
  border-radius: 26px;
  padding: 22px;
  box-shadow: 0 10px 30px -18px rgba(11, 31, 28, 0.25);
  position: relative;
}
.tile h2 {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--jk-ink);
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 99px;
  background: var(--jk-pill-bg);
  border: 1px solid var(--jk-line);
  font-size: 12px;
  font-weight: 700;
  color: var(--jk-ink);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.pill .sq {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  background: #f08a1c;
}

.lb-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  align-items: center;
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
  min-height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  border: 0;
  background: transparent;
  font-weight: 700;
  font-size: 13px;
  color: var(--jk-ink-2);
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}
.seg button[aria-pressed="true"] {
  background: #0f2e2a;
  color: #fbbf24;
}

.lb-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);
  gap: 16px;
}

/* PODIUM */
.podium {
  border-radius: 26px;
  padding: 28px 22px 0;
  overflow: hidden;
  background:
    radial-gradient(60% 70% at 50% 100%, rgba(255, 181, 71, 0.28), transparent 70%),
    linear-gradient(180deg, var(--jk-tile), rgba(255, 255, 255, 0.1));
  border: 1px solid var(--jk-tile-border);
  box-shadow: 0 10px 30px -18px rgba(11, 31, 28, 0.25);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}
.podium-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  align-items: end;
}
.podium-card {
  position: relative;
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 4px;
}
.crown {
  position: absolute;
  top: -16px;
  color: #f59e0b;
  animation: bob 2.6s ease-in-out infinite;
}
@keyframes bob {
  50% {
    transform: translateY(-5px);
  }
}
.pod-av {
  width: 70px;
  height: 70px;
  border-radius: 22px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #2a2f2c, #121614);
  box-shadow: 0 12px 24px -12px rgba(0, 0, 0, 0.5);
  margin-top: 14px;
}
.p1 .pod-av {
  width: 84px;
  height: 84px;
  box-shadow:
    0 0 0 4px #fbbf24,
    0 16px 30px -12px rgba(240, 138, 28, 0.6);
}
.pod-av img {
  width: 58%;
  height: 58%;
  object-fit: contain;
}
.pod-name {
  font-size: 14.5px;
  margin-top: 8px;
  line-height: 1.2;
  color: var(--jk-ink);
}
.podium-card.me .pod-name::after {
  content: " · Anda";
  color: #14b8a6;
}
.pod-area {
  font-size: 11.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
}
.pod-val {
  font-weight: 800;
  font-size: 17px;
  margin: 4px 0 8px;
  color: var(--jk-ink);
}
.pod-base {
  width: 100%;
  border-radius: 18px 18px 0 0;
  display: grid;
  place-items: start center;
  padding-top: 10px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0.2));
  border-top: 3px solid rgba(255, 255, 255, 0.9);
  transform-origin: bottom;
  animation: podRise 0.95s cubic-bezier(0.32, 0.72, 0, 1) both;
}
:global(html.dark) .pod-base {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.12), transparent);
  border-top-color: rgba(255, 255, 255, 0.25);
}
.p1 .pod-base {
  background: linear-gradient(180deg, rgba(255, 181, 71, 0.58), rgba(255, 181, 71, 0.12));
  border-top-color: #f08a1c;
}
.p2 .pod-base {
  background: linear-gradient(180deg, rgba(20, 184, 166, 0.4), rgba(20, 184, 166, 0.06));
  border-top-color: #14b8a6;
}
.pod-base span {
  font-size: 32px;
  font-weight: 800;
  color: var(--jk-ink-2);
}
@keyframes podRise {
  from {
    transform: scaleY(0);
  }
}

/* SIDEBAR */
.lb-side {
  display: grid;
  gap: 16px;
  align-content: start;
}
.me-card {
  background:
    radial-gradient(circle at 90% 0%, rgba(20, 184, 166, 0.35), transparent 50%),
    linear-gradient(160deg, #0b1f1c, #0f3b36);
  color: #f3f5ef;
  border-color: transparent;
}
.me-tag {
  color: #c6f432;
  font-weight: 700;
  font-size: 11.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.me-rank {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin: 6px 0 14px;
}
.me-rank b {
  font-size: 44px;
  font-weight: 800;
  letter-spacing: -0.04em;
  color: #fbbf24;
  line-height: 1;
}
.me-rank span {
  font-weight: 700;
  font-size: 15px;
}
.me-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.me-stats div {
  background: rgba(243, 245, 239, 0.08);
  border-radius: 16px;
  padding: 11px 12px;
}
.me-stats small {
  display: block;
  font-size: 11.5px;
  color: rgba(243, 245, 239, 0.65);
  font-weight: 600;
}
.me-stats b {
  font-size: 18px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
}
.me-gap {
  margin: 14px 0;
  font-size: 13px;
  color: rgba(243, 245, 239, 0.86);
  display: flex;
  gap: 8px;
  align-items: flex-start;
  line-height: 1.45;
}
.me-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  border-radius: 999px;
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 800;
  background: #c6f432;
  color: #1a2e05;
  transition: transform 0.2s;
}
.me-cta:hover {
  transform: translateY(-2px);
}
.prize {
  display: flex;
  gap: 14px;
  align-items: center;
}

/* LIST */
.lb-list ol {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.lb-row {
  display: grid;
  grid-template-columns: 36px 46px minmax(0, 1.4fr) minmax(0, 1fr) 86px 76px;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 18px;
  transition: background 0.2s;
}
.lb-row:hover {
  background: var(--jk-tile-solid);
}
.lb-row.me {
  background: rgba(198, 244, 50, 0.16);
  box-shadow: inset 0 0 0 1.5px rgba(101, 163, 13, 0.35);
}
.lb-rank {
  font-weight: 800;
  font-size: 17px;
  text-align: center;
  color: var(--jk-ink-3);
}
.lb-row.top .lb-rank {
  color: #d97706;
}
.lb-av {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #2a2f2c, #121614);
}
.lb-av img {
  width: 28px;
  height: 28px;
  object-fit: contain;
}
.lb-who b {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14.5px;
  color: var(--jk-ink);
}
.lb-who small {
  font-size: 11.5px;
  color: var(--jk-ink-3);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.lb-badge {
  color: #14b8a6;
  display: inline-grid;
}
.lb-you {
  font-size: 10.5px;
  padding: 2px 8px;
  border-radius: 99px;
  background: #c6f432;
  color: #1a2e05;
  font-weight: 800;
}
.lb-bar {
  height: 8px;
  border-radius: 99px;
  background: var(--jk-line);
  overflow: hidden;
}
.lb-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #ffb547, #f08a1c);
  transform-origin: left;
  animation: barGrow 1s cubic-bezier(0.32, 0.72, 0, 1) both;
}
@keyframes barGrow {
  from {
    transform: scaleX(0);
  }
}
.lb-val {
  font-weight: 800;
  text-align: right;
  font-size: 14px;
  color: var(--jk-ink);
}
.lb-co2 {
  font-size: 12px;
  font-weight: 700;
  color: var(--jk-ink-3);
  text-align: right;
}

@media (max-width: 1100px) {
  .lb-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 640px) {
  .lb-row {
    grid-template-columns: 28px 40px minmax(0, 1fr) auto;
    gap: 10px;
  }
  .lb-bar,
  .lb-co2 {
    display: none;
  }
  .lb-av {
    width: 40px;
    height: 40px;
  }
  .pod-av {
    width: 54px;
    height: 54px;
  }
  .p1 .pod-av {
    width: 64px;
    height: 64px;
  }
  .pod-name {
    font-size: 12.5px;
  }
  .pod-val {
    font-size: 14px;
  }
  .podium {
    padding: 22px 12px 0;
  }
  .podium-row {
    gap: 8px;
  }
}
</style>
