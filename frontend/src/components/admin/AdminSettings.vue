<script setup lang="ts">
import { onMounted, reactive, watch } from "vue";
import { Info } from "lucide-vue-next";
import { rupiah, send, tanggalWib, useAdminData } from "./useAdmin";

interface Settings {
  minPayoutIdr: number;
  factoryPricePerL: number;
  rates: { rateId: string | null; zoneId: string; zoneName: string; zoneActive: boolean; cashPerL: number | null; pointsPerL: number | null; minL: number | null; startsAt: string | null }[];
  badgeRule: { version: string; windowDays: number; minVisits: number; minL: number } | null;
  impact: { water: number | null; carbon: { pathway: string; factor: number }[] };
}

const { data, error, busy, load, run } = useAdminData<Settings>(() => "/admin/settings");
onMounted(load);

const money = reactive({ minPayoutIdr: 0, factoryPricePerL: 0 });
const rates = reactive<Record<string, { cashPerL: number | null; pointsPerL: number | null; minL: number | null }>>({});
const badge = reactive({ windowDays: 90, minVisits: 3, minL: 30 });
const impact = reactive({ water: 0, biodiesel: 0 });

watch(data, (d) => {
  if (!d) return;
  money.minPayoutIdr = d.minPayoutIdr;
  money.factoryPricePerL = d.factoryPricePerL;
  for (const r of d.rates) rates[r.zoneId] = { cashPerL: r.cashPerL, pointsPerL: r.pointsPerL, minL: r.minL ?? 2 };
  if (d.badgeRule) Object.assign(badge, { windowDays: d.badgeRule.windowDays, minVisits: d.badgeRule.minVisits, minL: d.badgeRule.minL });
  impact.water = d.impact.water ?? 0;
  impact.biodiesel = d.impact.carbon.find((c) => c.pathway === "biodiesel")?.factor ?? 0;
});

const stamp = () => new Date().toISOString().replace(/\D/g, "").slice(0, 14);

function saveMoney() {
  run(() => send("/admin/settings", "PUT", { ...money }), "Pengaturan keuangan disimpan");
}

function saveRate(zoneId: string) {
  const r = rates[zoneId];
  if (!r.cashPerL || !r.pointsPerL || !r.minL) {
    window.alert("Isi harga beli, Green Points, dan minimal liter terlebih dahulu.");
    return;
  }
  run(
    () => send("/ops/rates", "POST", { zoneId, cashPerL: r.cashPerL, pointsPerL: r.pointsPerL, minL: r.minL, startsAt: new Date().toISOString() }),
    "Harga baru berlaku untuk setoran berikutnya"
  );
}

function saveBadge() {
  run(
    () => send("/ops/badge-rules", "POST", { ...badge, version: `BADGE-${stamp()}`, startsAt: tanggalWib() }),
    "Ambang Green Merchant Badge diperbarui"
  );
}

// Faktor dampak berlaku mulai besok (WIB) agar setoran yang sudah dikreditkan
// hari ini tidak ikut dihitung ulang.
async function saveImpact() {
  const v = stamp();
  const besok = tanggalWib(1);
  await run(async () => {
    await send("/ops/impact-methods", "POST", {
      metric: "water", pathway: "all", version: `WATER-${v}`, factor: impact.water,
      scopeNote: "Diatur Admin lewat Pengaturan", source: "Pengaturan Admin JelantahKu", validFrom: besok,
    });
    await send("/ops/impact-methods", "POST", {
      metric: "carbon", pathway: "biodiesel", version: `CARBON-${v}`, factor: impact.biodiesel,
      scopeNote: "Diatur Admin lewat Pengaturan", source: "Pengaturan Admin JelantahKu", validFrom: besok,
    });
  }, `Faktor dampak baru berlaku mulai ${besok}`);
}
</script>

<template>
  <div class="adm-grid">
    <p class="adm-note" role="note">
      <Info class="h-4 w-4 shrink-0 mt-0.5" />
      <span>Perubahan hanya berlaku untuk transaksi berikutnya. Setoran lama tetap memakai harga saat itu.</span>
    </p>
    <p v-if="error" class="adm-note">{{ error }}</p>

    <section class="adm-card">
      <h2>Harga beli per liter & Green Points</h2>
      <p class="adm-sub">Per titik pengumpulan. Menyimpan membuat tarif baru yang berlaku mulai sekarang.</p>
      <div class="adm-table-wrap">
        <table class="adm-table">
          <thead><tr><th>Titik</th><th>Harga beli / L (Rp)</th><th>Green Points / L</th><th>Minimal (L)</th><th></th></tr></thead>
          <tbody>
            <tr v-for="r in data?.rates || []" :key="r.zoneId">
              <td><b>{{ r.zoneName }}</b><div class="adm-hint">{{ r.rateId ? `Sekarang ${rupiah(r.cashPerL)} · ${r.pointsPerL} poin` : "Belum ada tarif — isi lalu Simpan" }}</div></td>
              <td><input v-model.number="rates[r.zoneId].cashPerL" type="number" min="1" step="100" class="adm-input" :aria-label="`Harga beli ${r.zoneName}`" /></td>
              <td><input v-model.number="rates[r.zoneId].pointsPerL" type="number" min="1" class="adm-input" :aria-label="`Poin ${r.zoneName}`" /></td>
              <td><input v-model.number="rates[r.zoneId].minL" type="number" min="0.5" step="0.5" class="adm-input" :aria-label="`Minimal liter ${r.zoneName}`" /></td>
              <td><button type="button" class="btn-lime adm-btn" :disabled="busy" @click="saveRate(r.zoneId)">Simpan</button></td>
            </tr>
            <tr v-if="data && !data.rates.length"><td colspan="5" class="adm-empty">Belum ada titik pengumpulan.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <div class="adm-grid two">
      <section class="adm-card">
        <h2>Penarikan & harga jual</h2>
        <p class="adm-sub">Harga jual ke pabrik dipakai untuk simulasi margin di Beranda.</p>
        <form class="adm-form" @submit.prevent="saveMoney">
          <div class="adm-field">
            <label for="set-min">Penarikan minimal (Rp)</label>
            <input id="set-min" v-model.number="money.minPayoutIdr" type="number" min="0" step="1000" class="adm-input" />
          </div>
          <div class="adm-field">
            <label for="set-factory">Harga jual ke pabrik per liter (Rp)</label>
            <input id="set-factory" v-model.number="money.factoryPricePerL" type="number" min="0" step="100" class="adm-input" />
          </div>
          <div><button class="btn-lime adm-btn" :disabled="busy">Simpan</button></div>
        </form>
      </section>

      <section class="adm-card">
        <h2>Ambang Green Merchant Badge</h2>
        <p class="adm-sub">Syarat UMKM mendapat badge. Versi aktif: {{ data?.badgeRule?.version || "-" }}</p>
        <form class="adm-form row" @submit.prevent="saveBadge">
          <div class="adm-field">
            <label for="b-window">Periode (hari)</label>
            <input id="b-window" v-model.number="badge.windowDays" type="number" min="1" class="adm-input" />
          </div>
          <div class="adm-field">
            <label for="b-visits">Minimal setoran</label>
            <input id="b-visits" v-model.number="badge.minVisits" type="number" min="1" class="adm-input" />
          </div>
          <div class="adm-field">
            <label for="b-liter">Minimal liter</label>
            <input id="b-liter" v-model.number="badge.minL" type="number" min="1" class="adm-input" />
          </div>
          <div><button class="btn-lime adm-btn" :disabled="busy">Simpan</button></div>
        </form>
      </section>
    </div>

    <section class="adm-card">
      <h2>Faktor dampak</h2>
      <p class="adm-sub">Dipakai untuk menghitung air terselamatkan dan CO₂ yang dihindari per liter jelantah.</p>
      <form class="adm-form row" @submit.prevent="saveImpact">
        <div class="adm-field">
          <label for="i-water">Air terselamatkan (L air / L jelantah)</label>
          <input id="i-water" v-model.number="impact.water" type="number" min="0" step="1" class="adm-input" />
        </div>
        <div class="adm-field">
          <label for="i-carbon">CO₂ dihindari biodiesel (kg CO₂e / L)</label>
          <input id="i-carbon" v-model.number="impact.biodiesel" type="number" step="0.01" class="adm-input" />
        </div>
        <div><button class="btn-lime adm-btn" :disabled="busy">Simpan</button></div>
      </form>
    </section>
  </div>
</template>
