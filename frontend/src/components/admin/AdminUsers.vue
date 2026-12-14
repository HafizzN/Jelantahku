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
      <div class="adm-toolbar">
        <input v-model="q" type="search" class="adm-input" placeholder="Cari nama atau email…" aria-label="Cari pengguna" @input="onSearch" />
        <select v-model="role" class="adm-input" style="flex: 0 0 150px" aria-label="Filter peran" @change="users.load()">
          <option value="">Semua peran</option>
          <option v-for="(label, key) in ROLE_LABEL" :key="key" :value="key">{{ label }}</option>
        </select>
      </div>
      <div class="adm-table-wrap">
        <table class="adm-table">
          <thead><tr><th>Nama</th><th>Peran</th><th>Status</th><th></th></tr></thead>
          <tbody>
            <tr v-for="u in users.data.value?.users || []" :key="u.id">
              <td><b>{{ u.displayName }}</b><div class="adm-hint">{{ u.email || "-" }}</div></td>
              <td><span v-for="r in u.roles" :key="r" class="adm-badge role-badge mr-1"><img v-if="ROLE_ICON[r]" :src="ROLE_ICON[r]" alt="" width="16" height="16" />{{ ROLE_LABEL[r] || r }}</span></td>
              <td><span class="adm-badge" :class="u.disabled ? 'off' : 'ok'">{{ u.disabled ? "Nonaktif" : "Aktif" }}</span></td>
              <td>
                <button v-if="u.id !== auth.actor?.id" type="button" class="adm-link" :disabled="users.busy.value" @click="toggle(u)">
                  {{ u.disabled ? "Aktifkan" : "Nonaktifkan" }}
                </button>
                <span v-else class="adm-hint">Anda</span>
              </td>
            </tr>
            <tr v-if="users.data.value && !users.data.value.users.length"><td colspan="4" class="adm-empty">Tidak ada pengguna yang cocok.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="adm-card">
      <h2>Log aktivitas</h2>
      <p class="adm-sub">Perubahan dan transaksi penting terbaru.</p>
      <ul class="space-y-2.5">
        <li v-for="(e, i) in audit" :key="i" class="text-xs">
          <div><b class="text-[var(--jk-ink)]">{{ e.actorName }}</b> · {{ e.entityType }} · <span class="adm-badge">{{ e.action }}</span></div>
          <div class="adm-hint">{{ tanggal(e.at) }}<template v-if="e.reason"> — {{ e.reason }}</template></div>
        </li>
        <li v-if="!audit.length" class="adm-empty">Belum ada aktivitas.</li>
      </ul>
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
</style>
