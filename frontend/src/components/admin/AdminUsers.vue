<script setup lang="ts">
import { onMounted, ref } from "vue";
import { apiFetch } from "../../lib/api";
import { useAuthStore } from "../../stores/auth";
import { send, tanggal, useAdminData } from "./useAdmin";

const auth = useAuthStore();
const q = ref("");
const role = ref("");
const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  courier: "Kurir",
  umkm: "UMKM",
  facility: "Fasilitas",
  household: "Rumah Tangga",
};
const ROLE_ICON: Record<string, string> = {
  admin: "/icons/admin.webp",
  courier: "/icons/courier.webp",
  umkm: "/icons/umkm.webp",
  household: "/icons/household.webp",
};

// Log aktivitas: ubah kode teknis menjadi kalimat yang mudah dibaca.
const ENTITY_LABEL: Record<string, string> = {
  account: "Akun",
  app_setting: "Pengaturan",
  deposit: "Setoran",
  payout: "Penarikan",
  shipment: "Kiriman batch",
  voucher: "Voucher",
  reward: "Hadiah",
  tank: "Tanki",
};
const ACTION_LABEL: Record<string, string> = {
  created: "dibuat",
  updated: "diubah",
  deleted: "dihapus",
  disabled: "dinonaktifkan",
  enabled: "diaktifkan",
  requested: "diajukan",
  assigned: "ditugaskan ke kurir",
  en_route: "kurir dalam perjalanan",
  inspected: "ditakar",
  credited: "dikreditkan",
  rejected: "ditolak",
  held: "ditahan",
  approved: "disetujui",
  paid: "dibayar",
  received: "diterima fasilitas",
  redeemed: "ditukarkan",
};
const ENTITY_TONE: Record<string, string> = {
  deposit: "tone-oil",
  shipment: "tone-teal",
  payout: "tone-gold",
  account: "tone-blue",
  app_setting: "tone-grey",
};
function eventTitle(e: any) {
  const ent = ENTITY_LABEL[e.entityType] ?? e.entityType;
  const act = ACTION_LABEL[e.action] ?? e.action.replace(/_/g, " ");
  return `${ent} ${act}`;
}
function eventNote(reason?: string | null) {
  if (!reason) return "";
  const accepted = /^accepted:([\d.]+)L$/.exec(reason);
  if (accepted) return `${Number(accepted[1]).toLocaleString("id-ID", { maximumFractionDigits: 2 })} L diterima`;
  if (reason.startsWith("assigned_to:")) return "";
  return reason.replace(/_/g, " ");
}
function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
}

const users = useAdminData<{ users: any[] }>(
  () => `/admin/users?q=${encodeURIComponent(q.value)}&role=${encodeURIComponent(role.value)}`
);
const audit = ref<any[]>([]);

async function loadAudit() {
  audit.value = (await apiFetch<any>("/admin/audit?limit=60")).events;
}
onMounted(() => {
  users.load();
  loadAudit();
});

let timer: ReturnType<typeof setTimeout> | undefined;
function onSearch() {
  clearTimeout(timer);
  timer = setTimeout(users.load, 300);
}

async function toggle(u: any) {
  if (!u.disabled && !window.confirm(`Nonaktifkan akun ${u.displayName}? Mereka tidak akan bisa masuk sampai diaktifkan lagi.`)) return;
  const ok = await users.run(
    () => send(`/admin/users/${u.id}`, "PATCH", { disabled: !u.disabled }),
    u.disabled ? "Akun diaktifkan" : "Akun dinonaktifkan"
  );
  if (ok) loadAudit();
}
</script>

<template>
  <div class="adm-grid two">
    <section class="adm-card">
      <h2>Pengguna</h2>
      <p class="adm-sub">Semua akun beserta perannya.</p>
      <div class="adm-toolbar users-toolbar">
        <input v-model="q" type="search" class="adm-input" placeholder="Cari nama atau email…" aria-label="Cari pengguna" @input="onSearch" />
        <select v-model="role" class="adm-input" aria-label="Filter peran" @change="users.load()">
          <option value="">Semua peran</option>
          <option v-for="(label, key) in ROLE_LABEL" :key="key" :value="key">{{ label }}</option>
        </select>
      </div>

      <ul class="user-list">
        <li v-for="u in users.data.value?.users || []" :key="u.id" class="user-row" :class="{ off: u.disabled }">
          <span class="avatar" aria-hidden="true">{{ initials(u.displayName) }}</span>
          <div class="who">
            <b>{{ u.displayName }}</b>
            <span class="adm-hint">{{ u.email || "-" }}</span>
            <div class="roles">
              <span v-for="r in u.roles" :key="r" class="adm-badge role-badge">
                <img v-if="ROLE_ICON[r]" :src="ROLE_ICON[r]" alt="" width="16" height="16" />{{ ROLE_LABEL[r] || r }}
              </span>
            </div>
          </div>
          <div class="side">
            <span class="adm-badge" :class="u.disabled ? 'off' : 'ok'">{{ u.disabled ? "Nonaktif" : "Aktif" }}</span>
            <button v-if="u.id !== auth.actor?.id" type="button" class="adm-link" :disabled="users.busy.value" @click="toggle(u)">
              {{ u.disabled ? "Aktifkan" : "Nonaktifkan" }}
            </button>
            <span v-else class="adm-hint">Anda</span>
          </div>
        </li>
        <li v-if="users.data.value && !users.data.value.users.length" class="adm-empty">Tidak ada pengguna yang cocok.</li>
      </ul>
    </section>

    <section class="adm-card">
      <h2>Log aktivitas</h2>
      <p class="adm-sub">Perubahan dan transaksi penting terbaru.</p>
      <ol class="timeline">
        <li v-for="(e, i) in audit" :key="i" :class="ENTITY_TONE[e.entityType] || 'tone-grey'">
          <span class="dot" aria-hidden="true"></span>
          <div class="ev">
            <p class="ev-title">{{ eventTitle(e) }}</p>
            <p class="ev-meta">
              oleh <b>{{ e.actorName }}</b>
              <template v-if="eventNote(e.reason)"> · {{ eventNote(e.reason) }}</template>
            </p>
            <time class="adm-hint">{{ tanggal(e.at) }}</time>
          </div>
        </li>
        <li v-if="!audit.length" class="adm-empty">Belum ada aktivitas.</li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.role-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.role-badge img {
  border-radius: 50%;
}
.users-toolbar { flex-wrap: wrap; }
.users-toolbar .adm-input:first-child { flex: 1 1 200px; min-width: 0; }
.users-toolbar select { flex: 1 1 140px; min-width: 0; }

/* ---------- Daftar pengguna ---------- */
.user-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.user-row {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 12px;
  border-radius: 18px;
  border: 1px solid var(--jk-line);
  background: var(--jk-tile-solid);
}
.user-row.off { opacity: 0.65; }
.avatar {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 800;
  color: #5a3a00;
  background: linear-gradient(140deg, #ffd66b, #f2a516);
}
.who { display: grid; gap: 2px; min-width: 0; }
.who b { color: var(--jk-ink); font-size: 13.5px; line-height: 1.25; }
.who .adm-hint { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.roles { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.side { display: grid; justify-items: end; gap: 6px; }

/* ---------- Linimasa aktivitas ---------- */
.timeline { position: relative; margin: 0; padding: 0; list-style: none; }
.timeline > li {
  position: relative;
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr);
  gap: 12px;
  padding-bottom: 14px;
}
.timeline > li:not(:last-child)::before {
  content: "";
  position: absolute;
  left: 6px;
  top: 16px;
  bottom: 0;
  width: 2px;
  background: var(--jk-line);
}
.timeline .dot {
  width: 14px;
  height: 14px;
  margin-top: 3px;
  border-radius: 50%;
  background: var(--tone);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--tone) 22%, transparent);
}
.tone-oil { --tone: #f2a516; }
.tone-teal { --tone: #0f766e; }
.tone-gold { --tone: #d97706; }
.tone-blue { --tone: #3b82f6; }
.tone-grey { --tone: #94a3b8; }
.ev { min-width: 0; }
.ev-title { margin: 0; font-size: 13.5px; font-weight: 800; color: var(--jk-ink); }
.ev-meta { margin: 2px 0; font-size: 12px; color: var(--jk-ink-2); overflow-wrap: anywhere; }
.ev-meta b { color: var(--jk-ink); }

@media (max-width: 480px) {
  .user-row { grid-template-columns: 36px minmax(0, 1fr); }
  .avatar { width: 36px; height: 36px; font-size: 12px; }
  .side {
    grid-column: 2;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
}
</style>

