<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { apiFetch } from "../../lib/api";
import { send, tanggal, tanggalWib, useAdminData } from "./useAdmin";

const section = ref<"titik" | "reward" | "staf">("titik");

// ---- Titik pengumpulan ----
const zonesData = useAdminData<any>(() => "/ops/overview");
const newZone = reactive({ name: "", address: "" });
const editZone = ref<{ id: string; name: string; address: string; active: boolean } | null>(null);

function addZone() {
  zonesData
    .run(() => send("/ops/zones", "POST", { ...newZone, active: true }), "Titik pengumpulan ditambahkan")
    .then((ok) => ok && Object.assign(newZone, { name: "", address: "" }));
}
function saveZone() {
  const z = editZone.value;
  if (!z) return;
  zonesData
    .run(() => send(`/ops/zones/${z.id}`, "PATCH", { name: z.name, address: z.address, active: z.active }), "Titik pengumpulan diperbarui")
    .then((ok) => ok && (editZone.value = null));
}
function toggleZone(z: any) {
  zonesData.run(
    () => send(`/ops/zones/${z.id}`, "PATCH", { name: z.name, active: !z.active }),
    z.active ? "Titik dinonaktifkan" : "Titik diaktifkan"
  );
}

// ---- Slot penjemputan (tanpa slot, titik tidak bisa dipesan) ----
const newSlot = reactive({ zoneId: "", date: tanggalWib(1), start: "08:00", end: "12:00", capacity: 10 });
const zoneName = (id: string) => (zonesData.data.value?.zones || []).find((z: any) => z.id === id)?.name || "-";
const upcomingSlots = computed(() =>
  (zonesData.data.value?.slots || [])
    .filter((s: any) => new Date(s.ends_at) > new Date())
    .sort((a: any, b: any) => +new Date(a.starts_at) - +new Date(b.starts_at))
    .slice(0, 20)
);
const jam = (s: string) =>
  new Date(s).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
function addSlot() {
  const wib = (t: string) => `${newSlot.date}T${t}:00+07:00`;
  zonesData.run(
    () => send("/ops/slots", "POST", {
      zoneId: newSlot.zoneId, startsAt: wib(newSlot.start), endsAt: wib(newSlot.end), capacity: newSlot.capacity,
    }),
    "Slot penjemputan ditambahkan"
  );
}

// ---- Reward ----
const rewards = useAdminData<any>(() => "/admin/vouchers");
const blankOffer = () => ({ id: "", merchantId: "", title: "", terms: "", pricePoints: 100, reimbursement: 10000, remaining: 50, active: true, startsAt: "", endsAt: "" });
const offer = reactive(blankOffer());
const newPartner = ref("");

function editOffer(o: any) {
  Object.assign(offer, {
    id: o.id, merchantId: o.merchant_id, title: o.title, terms: o.terms, pricePoints: Number(o.price_points),
    reimbursement: Number(o.reimbursement), remaining: Number(o.remaining), active: o.active,
    startsAt: o.starts_at, endsAt: o.ends_at,
  });
}
function saveOffer() {
  const body = { ...offer };
  const isEdit = Boolean(offer.id);
  rewards
    .run(
      () => (isEdit ? send(`/offers/${offer.id}`, "PATCH", body) : send("/offers", "POST", body)),
      isEdit ? "Reward diperbarui" : "Reward ditambahkan"
    )
    .then((ok) => ok && Object.assign(offer, blankOffer()));
}
function toggleOffer(o: any) {
  editOffer(o);
  offer.active = !o.active;
  saveOffer();
}
function addPartner() {
  rewards
    .run(() => send("/admin/partners", "POST", { name: newPartner.value }), "Mitra reward ditambahkan")
    .then((ok) => ok && (newPartner.value = ""));
}

// ---- Akun staf ----
const staff = useAdminData<any>(() => "/admin/users?role=courier");
const admins = ref<any[]>([]);
const newStaff = reactive({ displayName: "", email: "", password: "", role: "courier" as "courier" | "admin" });
async function loadStaff() {
  await staff.load();
  admins.value = (await apiFetch<any>("/admin/users?role=admin")).users;
}
function addStaff() {
  staff
    .run(() => send("/admin/staff", "POST", { ...newStaff }), `Akun ${newStaff.role === "admin" ? "Admin" : "Kurir"} dibuat`)
    .then(async (ok) => {
      if (!ok) return;
      Object.assign(newStaff, { displayName: "", email: "", password: "", role: "courier" });
      admins.value = (await apiFetch<any>("/admin/users?role=admin")).users;
    });
}

onMounted(() => {
  zonesData.load();
  rewards.load();
  loadStaff();
});
</script>

<template>
  <div class="adm-grid">
    <div class="adm-seg self-start" role="group" aria-label="Pilih data master">
      <button type="button" :aria-pressed="section === 'titik'" @click="section = 'titik'">Titik pengumpulan</button>
      <button type="button" :aria-pressed="section === 'reward'" @click="section = 'reward'">Reward</button>
      <button type="button" :aria-pressed="section === 'staf'" @click="section = 'staf'">Akun staf</button>
    </div>

    <!-- TITIK PENGUMPULAN -->
    <template v-if="section === 'titik'">
      <section class="adm-card">
        <h2>Tambah titik pengumpulan</h2>
        <p class="adm-sub">Titik baru perlu tarif di tab Pengaturan dan slot jemput (di bawah) sebelum bisa dipesan.</p>
        <form class="adm-form row" @submit.prevent="addZone">
          <div class="adm-field">
            <label for="z-name">Nama titik</label>
            <input id="z-name" v-model="newZone.name" required minlength="2" class="adm-input" placeholder="Kec. Padang Utara" />
          </div>
          <div class="adm-field" style="grid-column: span 2">
            <label for="z-addr">Alamat</label>
            <input id="z-addr" v-model="newZone.address" class="adm-input" placeholder="Jl. …" />
          </div>
          <div><button class="btn-lime adm-btn" :disabled="zonesData.busy.value">Tambah</button></div>
        </form>
      </section>
      <section class="adm-card">
        <h2>Daftar titik pengumpulan</h2>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Nama</th><th>Alamat</th><th>Status</th><th></th></tr></thead>
            <tbody>
              <tr v-for="z in zonesData.data.value?.zones || []" :key="z.id">
                <template v-if="editZone && editZone.id === z.id">
                  <td><input v-model="editZone.name" class="adm-input" aria-label="Nama titik" /></td>
                  <td><input v-model="editZone.address" class="adm-input" aria-label="Alamat titik" /></td>
                  <td>
                    <label class="flex items-center gap-1.5 text-xs"><input v-model="editZone.active" type="checkbox" /> Aktif</label>
                  </td>
                  <td class="flex gap-1.5">
                    <button type="button" class="btn-lime adm-btn" :disabled="zonesData.busy.value" @click="saveZone">Simpan</button>
                    <button type="button" class="adm-link" @click="editZone = null">Batal</button>
                  </td>
                </template>
                <template v-else>
                  <td><b>{{ z.name }}</b></td>
                  <td>{{ z.address || "-" }}</td>
                  <td><span class="adm-badge" :class="z.active ? 'ok' : 'off'">{{ z.active ? "Aktif" : "Nonaktif" }}</span></td>
                  <td class="flex gap-3">
                    <button type="button" class="adm-link" @click="editZone = { id: z.id, name: z.name, address: z.address || '', active: z.active }">Ubah</button>
                    <button type="button" class="adm-link" :disabled="zonesData.busy.value" @click="toggleZone(z)">{{ z.active ? "Nonaktifkan" : "Aktifkan" }}</button>
                  </td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="adm-card">
        <h2>Slot penjemputan</h2>
        <p class="adm-sub">Jadwal yang bisa dipilih penyetor saat memesan. Waktu dalam WIB.</p>
        <form class="adm-form row" @submit.prevent="addSlot">
          <div class="adm-field">
            <label for="s-zone">Titik</label>
            <select id="s-zone" v-model="newSlot.zoneId" required class="adm-input">
              <option value="" disabled>Pilih titik</option>
              <option v-for="z in (zonesData.data.value?.zones || []).filter((x: any) => x.active)" :key="z.id" :value="z.id">{{ z.name }}</option>
            </select>
          </div>
          <div class="adm-field">
            <label for="s-date">Tanggal</label>
            <input id="s-date" v-model="newSlot.date" type="date" required class="adm-input" />
          </div>
          <div class="adm-field">
            <label for="s-start">Mulai</label>
            <input id="s-start" v-model="newSlot.start" type="time" required class="adm-input" />
          </div>
          <div class="adm-field">
            <label for="s-end">Selesai</label>
            <input id="s-end" v-model="newSlot.end" type="time" required class="adm-input" />
          </div>
          <div class="adm-field">
            <label for="s-cap">Kapasitas</label>
            <input id="s-cap" v-model.number="newSlot.capacity" type="number" min="1" required class="adm-input" />
          </div>
          <div><button class="btn-lime adm-btn" :disabled="zonesData.busy.value">Tambah slot</button></div>
        </form>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Titik</th><th>Tanggal</th><th>Jam</th><th>Kapasitas</th></tr></thead>
            <tbody>
              <tr v-for="sl in upcomingSlots" :key="sl.id">
                <td><b>{{ zoneName(sl.zone_id) }}</b></td>
                <td>{{ tanggal(sl.starts_at) }}</td>
                <td>{{ jam(sl.starts_at) }}–{{ jam(sl.ends_at) }}</td>
                <td>{{ sl.capacity }}</td>
              </tr>
              <tr v-if="!upcomingSlots.length"><td colspan="4" class="adm-empty">Belum ada slot mendatang.</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- REWARD -->
    <template v-else-if="section === 'reward'">
      <div class="adm-grid two">
        <section class="adm-card">
          <h2>{{ offer.id ? "Ubah reward" : "Tambah reward" }}</h2>
          <p class="adm-sub">Reward yang bisa ditukar penyetor dengan Green Points di katalog.</p>
          <form class="adm-form" @submit.prevent="saveOffer">
            <div class="adm-field">
              <label for="o-title">Nama reward</label>
              <input id="o-title" v-model="offer.title" required minlength="3" class="adm-input" />
            </div>
            <div class="adm-field">
              <label for="o-partner">Mitra</label>
              <select id="o-partner" v-model="offer.merchantId" required class="adm-input" :disabled="Boolean(offer.id)">
                <option value="" disabled>Pilih mitra…</option>
                <option v-for="p in rewards.data.value?.partners || []" :key="p.id" :value="p.id">{{ p.name }}</option>
              </select>
            </div>
            <div class="adm-field">
              <label for="o-terms">Deskripsi</label>
              <textarea id="o-terms" v-model="offer.terms" required class="adm-input"></textarea>
            </div>
            <div class="adm-form row">
              <div class="adm-field">
                <label for="o-points">Harga poin</label>
                <input id="o-points" v-model.number="offer.pricePoints" type="number" min="1" required class="adm-input" />
              </div>
              <div class="adm-field">
                <label for="o-stock">Stok</label>
                <input id="o-stock" v-model.number="offer.remaining" type="number" min="0" required class="adm-input" />
              </div>
              <div class="adm-field">
                <label for="o-reimb">Penggantian ke mitra (Rp)</label>
                <input id="o-reimb" v-model.number="offer.reimbursement" type="number" min="0" step="500" required class="adm-input" />
              </div>
            </div>
            <label v-if="offer.id" class="flex items-center gap-2 text-xs font-semibold"><input v-model="offer.active" type="checkbox" /> Aktif di katalog</label>
            <div class="flex gap-2">
              <button class="btn-lime adm-btn" :disabled="rewards.busy.value">{{ offer.id ? "Simpan perubahan" : "Tambah reward" }}</button>
              <button v-if="offer.id" type="button" class="adm-link" @click="Object.assign(offer, blankOffer())">Batal</button>
            </div>
          </form>
        </section>
        <section class="adm-card">
          <h2>Mitra reward</h2>
          <p class="adm-sub">Toko atau UMKM tempat voucher ditukarkan.</p>
          <form class="adm-toolbar" @submit.prevent="addPartner">
            <input v-model="newPartner" required minlength="2" class="adm-input" placeholder="Nama mitra baru" aria-label="Nama mitra baru" />
            <button class="btn-forest adm-btn" :disabled="rewards.busy.value">Tambah mitra</button>
          </form>
          <ul class="space-y-1.5 text-sm">
            <li v-for="p in rewards.data.value?.partners || []" :key="p.id" class="flex justify-between">
              <span>{{ p.name }}</span>
              <span class="adm-hint">{{ (rewards.data.value?.offers || []).filter((o: any) => o.merchant_id === p.id).length }} reward</span>
            </li>
          </ul>
        </section>
      </div>
      <section class="adm-card">
        <h2>Daftar reward</h2>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>Reward</th><th>Mitra</th><th class="text-right">Poin</th><th class="text-right">Stok</th><th>Status</th><th></th></tr></thead>
            <tbody>
              <tr v-for="o in rewards.data.value?.offers || []" :key="o.id">
                <td><b>{{ o.title }}</b><div class="adm-hint">{{ o.terms }}</div></td>
                <td>{{ o.partner_name }}</td>
                <td class="num">{{ o.price_points }}</td>
                <td class="num">{{ o.remaining }}</td>
                <td><span class="adm-badge" :class="o.active ? 'ok' : 'off'">{{ o.active ? "Aktif" : "Nonaktif" }}</span></td>
                <td class="flex gap-3">
                  <button type="button" class="adm-link" @click="editOffer(o)">Ubah</button>
                  <button type="button" class="adm-link" :disabled="rewards.busy.value" @click="toggleOffer(o)">{{ o.active ? "Nonaktifkan" : "Aktifkan" }}</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- AKUN STAF -->
    <template v-else>
      <div class="adm-grid two">
        <section class="adm-card">
          <h2>Buat akun staf</h2>
          <p class="adm-sub">Akun Kurir atau Admin baru. Bagikan kata sandi awal secara langsung ke orangnya.</p>
          <form class="adm-form" @submit.prevent="addStaff">
            <div class="adm-field">
              <label for="s-name">Nama</label>
              <input id="s-name" v-model="newStaff.displayName" required minlength="2" class="adm-input" />
            </div>
            <div class="adm-field">
              <label for="s-email">Email</label>
              <input id="s-email" v-model="newStaff.email" type="email" required class="adm-input" autocomplete="off" />
            </div>
            <div class="adm-field">
              <label for="s-pass">Kata sandi awal</label>
              <input id="s-pass" v-model="newStaff.password" type="password" required minlength="8" class="adm-input" autocomplete="new-password" />
              <p class="adm-hint">Minimal 8 karakter.</p>
            </div>
            <div class="adm-seg self-start" role="group" aria-label="Peran staf">
              <button type="button" :aria-pressed="newStaff.role === 'courier'" @click="newStaff.role = 'courier'">Kurir</button>
              <button type="button" :aria-pressed="newStaff.role === 'admin'" @click="newStaff.role = 'admin'">Admin</button>
            </div>
            <div><button class="btn-lime adm-btn" :disabled="staff.busy.value">Buat akun</button></div>
          </form>
        </section>
        <section class="adm-card">
          <h2>Staf saat ini</h2>
          <p class="adm-sub">Aktif/nonaktifkan akun di tab Pengguna & audit.</p>
          <ul class="space-y-2 text-sm">
            <li v-for="u in [...admins, ...(staff.data.value?.users || [])].filter((u, i, all) => all.findIndex((x) => x.id === u.id) === i)" :key="u.id" class="flex items-center justify-between gap-2">
              <span><b>{{ u.displayName }}</b> <span class="adm-hint">{{ u.email }}</span></span>
              <span class="flex gap-1">
                <span v-if="u.roles.includes('admin')" class="adm-badge">Admin</span>
                <span v-if="u.roles.includes('courier')" class="adm-badge">Kurir</span>
                <span v-if="u.disabled" class="adm-badge off">Nonaktif</span>
              </span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>
