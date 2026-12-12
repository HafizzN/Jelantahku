# Penyederhanaan Peran (9 → 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengganti 9 peran JelantahKu v2 menjadi 5 (Rumah Tangga, UMKM, Fasilitas Biofuel, Kurir, Admin), dengan Admin menyerap Operator, Keuangan, Penelaah, dan Merchant, serta menambahkan halaman Pengaturan dan Data Master untuk Admin.

**Architecture:** Skema peran di database **tidak diubah** (tidak ada migrasi destruktif ke Neon). Lima peran produk dipetakan dari keanggotaan yang sudah ada lewat satu modul baru `backend/src/lib/roles.ts`, dan semua pengecekan `hasOperatorRole(...)` / pengecekan keanggotaan merchant diganti dengan helper dari modul itu. Pengaturan bisnis baru (penarikan minimal, harga jual pabrik) disimpan di tabel baru `app_setting` yang berversi `effective_from`, jadi perubahan hanya berlaku ke depan. Tabel ini ditambahkan lewat file SQL migrasi baru yang dijalankan otomatis oleh runner berbasis `to_regclass`.

**Tech Stack:** Express 5 + TypeScript, PGlite/Neon Postgres, vitest + supertest; Vue 3 + Pinia + vue-router + Tailwind v4, vue-tsc.

**Spec:** Pesan pengguna di sesi ini (daftar peran + fitur Admin 1–6) dan jawaban: (1) voucher divalidasi Admin, (2) UMKM cukup satu akun, (3) fitur Admin tambahan boleh ditambahkan.

## Global Constraints

- Kunci peran produk: `household`, `umkm`, `facility`, `courier`, `admin`. Label UI: "Rumah Tangga", "UMKM", "Fasilitas Biofuel", "Kurir", "Admin".
- Tidak ada `DROP`/`ALTER ... DROP` terhadap tabel atau constraint yang sudah ada. Perubahan skema hanya `CREATE TABLE IF NOT EXISTS` dan `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
- "Perubahan hanya berlaku untuk transaksi berikutnya": setoran lama tetap memakai `deposit.cash_per_l`/`points_per_l` yang sudah tersalin; pengaturan baru disimpan sebagai baris baru dengan `effective_from = now()`, tidak menimpa baris lama.
- Admin baru dibuat dengan keanggotaan organisasi `operator` peran `ops`. Kurir baru: organisasi `operator` peran `collector`.
- Pendaftaran publik hanya untuk `household`, `umkm`, `facility`. `merchant` ditolak dengan `INVALID_ACCOUNT_TYPE`. Kurir dan Admin hanya dibuat oleh Admin.
- Mitra reward = organisasi `kind='merchant'` tanpa anggota, dikelola Admin sebagai data.
- Semua teks UI dalam Bahasa Indonesia. Gaya dark-mode di `<style scoped>` memakai `:where(html.dark) .x`, bukan `:global(...)`.
- Nilai awal pengaturan: `min_payout_idr = 20000`, `factory_price_per_l = 10000`.
- Akun demo (lokal saja, kata sandi sama seperti sekarang): `admin@jelantahku.id`, `kurir@jelantahku.id`, `siti@jelantahku.id`, `umkm@jelantahku.id`, `fasilitas@jelantahku.id`.

## Review Focus

1. **Akun lama di Neon yang hanya punya keanggotaan `merchant` atau `staff`** harus tetap bisa login dan jatuh ke peran `household`, bukan error 500. → test di Task 1.
2. **Pemilik pertama (first admin) yang dulu dibuat dengan ops+finance+reviewer+collector** harus terdeteksi sebagai `admin` (dan boleh juga `courier`), tidak hilang aksesnya. → test di Task 1.
3. **Penarikan di bawah minimum** ditolak dengan kode `BELOW_MIN_PAYOUT` dan saldo tidak ditahan; tepat sama dengan minimum diterima. → test di Task 3.
4. **Mengubah harga per liter tidak mengubah setoran yang sudah dipesan.** → test di Task 3.
5. **Non-admin memanggil endpoint Admin** (pengaturan, voucher, staf, pengguna) mendapat 403, bukan 200 atau 500. → test di Task 2 dan Task 4.

---

## File Structure

**Backend**
- Create `backend/src/lib/roles.ts`: `ProductRole`, `productRolesOf`, `isAdmin`, `isCourier`, `requireAdmin`, `requireCourier`.
- Create `backend/sql/JelantahKu_Settings.sql`: tabel `app_setting` + kolom `zone.address`.
- Create `backend/src/lib/settings.ts`: baca/tulis pengaturan berversi.
- Create `backend/src/lib/admin.ts`: daftar pengguna, aktif/nonaktif akun, log audit.
- Create `backend/src/routes/admin.ts`: semua endpoint `/api/admin/*`.
- Modify `backend/src/lib/db.ts`: daftarkan migrasi baru di `MIGRATIONS`.
- Modify `backend/src/lib/domain.ts`, `crud.ts`, `auth.ts`, `role-analytics.ts`, `routes/api.ts`, `seed.ts`, `dummy-accounts.ts`.
- Tests: `backend/src/roles.test.ts`, `backend/src/admin.test.ts` (baru); `api.test.ts`, `role-analytics.test.ts` (diubah).

**Frontend**
- Create `frontend/src/views/AdminView.vue`: halaman Admin bertab.
- Create `frontend/src/components/admin/AdminSettings.vue`, `AdminMasterData.vue`, `AdminVouchers.vue`, `AdminUsers.vue`.
- Modify `frontend/src/stores/auth.ts`, `router/index.ts`, `components/AppShell.vue`, `views/RolePanelsView.vue`, `views/LoginView.vue`.

---

### Task 1: Modul peran produk

**Files:**
- Create: `backend/src/lib/roles.ts`
- Test: `backend/src/roles.test.ts`

**Interfaces:**
- Consumes: `ActorProfile`, `ActorMembership`, `DomainError`, `getActorProfile` dari `lib/domain.ts`; `DbClient` dari `lib/db.ts`.
- Produces:
  - `type ProductRole = "admin" | "courier" | "umkm" | "facility" | "household"`
  - `productRolesOf(p: ActorProfile): ProductRole[]`: urutan tetap `admin, courier, umkm, facility, household`; `household` selalu ada bila `personal_donor_id` ada atau daftar kosong.
  - `isAdmin(p)`: anggota aktif org `operator` dengan peran salah satu `ops|finance|reviewer`.
  - `isCourier(p)`: anggota aktif org `operator` peran `collector`.
  - `umkm`: `p.culinary_donor_id` ada **dan** `p.culinary_role === "owner"`.
  - `facility`: anggota aktif org `processor`.
  - `requireAdmin(client: DbClient, actorId: string): Promise<ActorProfile>`: throw `DomainError("FORBIDDEN", "Khusus Admin")`.
  - `requireCourier(client, actorId): Promise<ActorProfile>`: throw `DomainError("FORBIDDEN", "Khusus Kurir")`.

- [ ] **Step 1: Write the failing test** `roles.test.ts` dengan profil buatan (objek literal, tanpa DB):
  - `productRolesOf(ops+finance+reviewer+collector)` → `["admin","courier","household"]` (Review Focus 2).
  - `productRolesOf(hanya finance)` → mengandung `"admin"`.
  - `productRolesOf(merchant owner saja, personal_donor_id ada)` → `["household"]` (Review Focus 1).
  - `productRolesOf(culinary staff, culinary_role "staff")` → `["household"]`.
  - `productRolesOf(culinary owner)` → `["umkm","household"]`; `processor ops` → `["facility","household"]`.
  - org `operator` dengan `org_active:false` → bukan admin.
- [ ] **Step 2:** `pnpm --dir backend exec vitest run src/roles.test.ts` → FAIL (modul tidak ada).
- [ ] **Step 3:** Implementasi `lib/roles.ts` sesuai Interfaces.
- [ ] **Step 4:** Jalankan lagi → PASS.
- [ ] **Step 5:** Commit `feat(roles): petakan keanggotaan ke 5 peran produk`.

---

### Task 2: Ganti pengecekan hak akses ke 5 peran

**Files:**
- Modify: `backend/src/lib/domain.ts`, `backend/src/lib/crud.ts`, `backend/src/lib/auth.ts`, `backend/src/lib/role-analytics.ts`, `backend/src/routes/api.ts`
- Test: `backend/src/api.test.ts`, `backend/src/role-analytics.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `RoleDashboardKey = ProductRole`. `detectActorRoles` dibangun dari `productRolesOf`. Builder: `admin` → builder operator, `courier` → collector, `umkm` → donor (culinary), `facility` → processor, `household` → donor (personal). Label sesuai Global Constraints.
  - `RegistrationAccountType = "household" | "umkm" | "facility"`; nilai lama `culinary` dan `processor` diterima sebagai alias. First admin hanya mendapat peran `ops`.
  - `createManagedAccount({ actorId, displayName, email, password, role: "courier" | "admin" })`: memasukkan ke org operator pertama yang aktif; Admin → `ops`, Kurir → `collector`.

- [ ] **Step 1: Write the failing tests**, ditambahkan ke `api.test.ts`:
  - `POST /api/auth/register` dengan `accountType:"merchant"` → 400, `code:"INVALID_ACCOUNT_TYPE"`.
  - `POST /api/culinary/staff` sebagai UMKM → 404 (route dihapus).
  - `POST /api/vouchers/validate` sebagai `admin@` dengan token voucher dari seed → 200; sebagai `siti@` → 403 (Review Focus 5).
  - `POST /api/payouts/:id/resolve` dan `POST /api/ops/impact-methods` sebagai `admin@` → bukan 403.
  - Tes "ALL 9 roles" di kedua file berganti nama menjadi "ALL 5 roles" dan tetap mengiterasi `DUMMY_ACCOUNTS`.
- [ ] **Step 2:** `pnpm --dir backend test` → FAIL.
- [ ] **Step 3: Implementasi.**
  - Setiap `hasOperatorRole(p, "ops"|"finance"|"reviewer")` diganti `isAdmin(p)`; `"collector"` diganti `isCourier(p)`. Hapus `hasOperatorRole` dari ekspor setelah tidak dipakai.
  - `assertMerchantAccess`, `validateOrUseVoucher`, `create/update/deleteMerchantOffer`, `payMerchantSettlement`: pengecekan keanggotaan merchant diganti `requireAdmin`. Voucher di-scope ke `offer.merchant_id` milik voucher, bukan ke merchant aktor; `merchantId` di body menjadi opsional.
  - Hapus `addCulinaryStaffByEmail`, `removeCulinaryStaff` dan route `/culinary/staff*`. `assertCanDepositForDonor` hanya mengakui `owner`.
  - Hapus `GET /merchant/overview`; isinya dipindah ke Task 4 sebagai `GET /admin/vouchers`.
  - `/export` memakai `isAdmin`.
- [ ] **Step 4:** `pnpm --dir backend test` → PASS; `pnpm --dir backend exec tsc --noEmit` → tanpa error.
- [ ] **Step 5:** Commit `refactor(auth): ganti 9 peran dengan 5 peran produk`.

---

### Task 3: Pengaturan bisnis berversi + titik pengumpulan

**Files:**
- Create: `backend/sql/JelantahKu_Settings.sql`, `backend/src/lib/settings.ts`
- Modify: `backend/src/lib/db.ts` (`MIGRATIONS` += `{ file: "JelantahKu_Settings.sql", probe: "jelantahku.app_setting" }`), `backend/src/lib/domain.ts` (`requestPayout`), `backend/src/lib/crud.ts` (`createZone`/`updateZone` menerima `address`)
- Test: `backend/src/admin.test.ts`

**Interfaces:**
- SQL:
  - `app_setting(key text NOT NULL CHECK (key IN ('min_payout_idr','factory_price_per_l')), value numeric NOT NULL CHECK (value >= 0), effective_from timestamptz NOT NULL DEFAULT now(), set_by uuid REFERENCES account, PRIMARY KEY (key, effective_from))`.
  - `ALTER TABLE zone ADD COLUMN IF NOT EXISTS address text`.
  - Seed nilai awal dari Global Constraints dengan `effective_from = '2026-01-01'`.
- `settings.ts`:
  - `type SettingKey = "min_payout_idr" | "factory_price_per_l"`
  - `getSetting(key: SettingKey, client?: DbClient): Promise<number>`: baris dengan `effective_from <= now()` terbaru.
  - `getBusinessSettings(): Promise<BusinessSettings>` dengan `BusinessSettings = { minPayoutIdr: number; factoryPricePerL: number; rates: {zoneId, zoneName, cashPerL, pointsPerL, minL, startsAt}[]; badgeRule: {version, windowDays, minVisits, minL} | null; impact: {water: number | null; carbon: {pathway, factor}[]} }`. Tarif = `rate_plan` terkini per zona; badge = `badge_rule` dengan `starts_at` terbaru; dampak = `impact_method` dengan `valid_from` terbaru per metric/pathway.
  - `setSetting(client: DbClient, actorId: string, key: SettingKey, value: number): Promise<void>`: INSERT baris baru dan tulis `audit_event`.

- [ ] **Step 1: Write the failing tests** di `admin.test.ts` (setup: `resetDatabase` + seed):
  - `getSetting("min_payout_idr")` → `20000`.
  - Setelah `setSetting(..., "min_payout_idr", 30000)`, payout `29999` sebagai `siti@` → `BELOW_MIN_PAYOUT`, dan saldo `held` tidak berubah. Payout `30000` → sukses (Review Focus 3).
  - Simpan `cash_per_l` sebuah setoran `requested` dari seed, buat `rate_plan` baru untuk zonanya dengan `starts_at = now()`, lalu baca ulang setoran → `cash_per_l` tidak berubah (Review Focus 4).
  - `createZone` dengan `address: "Jl. Sudirman 1"` → baris zona menyimpan alamat.
- [ ] **Step 2:** `pnpm --dir backend exec vitest run src/admin.test.ts` → FAIL.
- [ ] **Step 3:** Implementasi SQL, `settings.ts`, pengecekan minimum di `requestPayout` (sebelum hold, pesan "Penarikan minimal Rp{n}"), dan `address` di CRUD zona.
- [ ] **Step 4:** Tes → PASS; seluruh suite tetap PASS.
- [ ] **Step 5:** Commit `feat(admin): pengaturan bisnis berversi dan alamat titik pengumpulan`.

---

### Task 4: Endpoint Admin

**Files:**
- Create: `backend/src/lib/admin.ts`, `backend/src/routes/admin.ts`
- Modify: `backend/src/app.ts` (atau tempat `apiRouter` dipasang): pasang `adminRouter` di `/api/admin`
- Test: `backend/src/admin.test.ts`

**Interfaces:**
- Semua route memakai `requireAuth`, lalu `requireAdmin`.

| Method & path | Body / query | Respons |
|---|---|---|
| `GET /admin/settings` | | `BusinessSettings` |
| `PUT /admin/settings` | `{ minPayoutIdr?, factoryPricePerL? }` | `BusinessSettings` |
| `GET /admin/deposits` | `?status=&q=&limit=50` | `{ deposits: [...] }` (semua setoran + nama penyetor + zona) |
| `GET /admin/vouchers` | | `{ offers, vouchers, settlements, partners }` |
| `POST /admin/partners` | `{ name }` | `{ partner }` (org `merchant`, `verified_at=now()`) |
| `POST /admin/staff` | `{ displayName, email, password, role: "courier"\|"admin" }` | 201 `{ account }` |
| `GET /admin/users` | `?q=&role=` | `{ users: {id, displayName, email, roles: ProductRole[], disabled, createdAt}[] }` |
| `PATCH /admin/users/:id` | `{ disabled: boolean }` | `{ user }`; menolak menonaktifkan diri sendiri (`CANNOT_DISABLE_SELF`) |
| `GET /admin/audit` | `?limit=100` | `{ events: {at, actorName, entityType, action}[] }` |
| `GET /admin/margin` | | `{ factoryPricePerL, avgBuyPricePerL, litersLast30d, grossMarginIdr }` |

- `lib/admin.ts` produces: `listUsers`, `setUserDisabled`, `listAuditEvents`, `getMarginSimulation`, `listAllDeposits`.
- Margin = `(factoryPricePerL − avgBuyPricePerL) × litersLast30d`, dengan liter = `inspection.accepted_l` 30 hari terakhir dan harga beli rata-rata = rata-rata tertimbang `deposit.cash_per_l`.

- [ ] **Step 1: Write the failing tests:**
  - Setiap route di tabel dipanggil sebagai `siti@` → 403 (Review Focus 5).
  - Sebagai `admin@`:
    - `PUT /admin/settings {minPayoutIdr: 25000}` lalu `GET` → `25000`.
    - `POST /admin/staff role:"courier"` → login akun baru berhasil dan `usage-dashboard` aktif `courier`.
    - `PATCH /admin/users/:id {disabled:true}` → login akun itu gagal `ACCOUNT_DISABLED`; pada diri sendiri → `CANNOT_DISABLE_SELF`.
    - `GET /admin/margin` → angka finit.
    - `GET /admin/audit` → panjang > 0 setelah perubahan pengaturan.
- [ ] **Step 2:** Tes → FAIL.
- [ ] **Step 3:** Implementasi `lib/admin.ts` dan `routes/admin.ts`.
- [ ] **Step 4:** Tes → PASS; `tsc --noEmit` bersih.
- [ ] **Step 5:** Commit `feat(admin): endpoint pengaturan, data master, pengguna, audit, margin`.

---

### Task 5: Seed dan akun demo 5 peran

**Files:**
- Modify: `backend/src/lib/dummy-accounts.ts`, `backend/src/lib/seed.ts`
- Test: suite yang sudah ada

- [ ] **Step 1:** `DUMMY_ACCOUNTS` jadi 5 entri (`roleKey` = `ProductRole`, email dari Global Constraints, deskripsi sesuai daftar fitur pengguna).
  - Seed: Admin mendapat keanggotaan `ops`; Kurir `collector`; UMKM = owner "RM Lamun Ombak Jaya"; Fasilitas = processor "PT Sumatra Bioenergi Lestari".
  - "Toko Sembako Berkah Minang" tetap ada sebagai mitra reward tanpa anggota, beserta penawaran dan vouchernya.
  - Hapus pembuatan akun staf, merchant, keuangan, dan penelaah.
- [ ] **Step 2:** `pnpm --dir backend test` → PASS (tes "ALL 5 roles" sekarang benar-benar 5).
- [ ] **Step 3:** Commit `chore(seed): akun demo untuk 5 peran`.

---

### Task 6: Frontend: navigasi, peran, panel non-admin

**Files:**
- Modify: `frontend/src/stores/auth.ts`, `frontend/src/router/index.ts`, `frontend/src/components/AppShell.vue`, `frontend/src/views/RolePanelsView.vue`, `frontend/src/views/LoginView.vue`

**Interfaces:**
- `auth.ts` produces: `ProductRole`, `roles: ComputedRef<ProductRole[]>` (logika sama dengan `productRolesOf`), `is(role: ProductRole): boolean`. `register` menerima `accountType: "household" | "umkm" | "facility"`.
- Rute:
  - `/kurir` (panel `petugas`), `/usaha`, `/fasilitas`, `/admin` (AdminView), `/akun`.
  - Redirect: `/petugas→/kurir`, `/operasional→/admin`, `/merchant→/admin?tab=voucher`.
  - `meta.role` dicek di `beforeEach`; peran yang tidak cocok diarahkan ke `/dashboard`.

- [ ] **Step 1: Implementasi.**
  - Menu AppShell dibangun dari `auth.is(...)`: Kurir → "Tugas kurir"; UMKM → "Usaha & Badge"; Fasilitas → "Fasilitas"; Admin → "Admin". Menu Merchant hilang.
  - RolePanelsView: hapus bagian "Anggota Tim Dapur" dan seluruh panel `merchant` serta `operasional`.
  - LoginView: pilihan daftar hanya Rumah Tangga / UMKM / Fasilitas Biofuel.
- [ ] **Step 2:** `pnpm --dir frontend exec vue-tsc -b --noEmit` → tanpa error.
- [ ] **Step 3: Verifikasi di browser.**
  - Login `kurir@`: menu memuat "Tugas kurir" dan tidak memuat "Admin". Buka `/admin` → diarahkan ke `/dashboard`.
  - Login `umkm@`: tidak ada bagian staf.
- [ ] **Step 4:** Commit `feat(ui): navigasi dan panel untuk 5 peran`.

---

### Task 7: Frontend: halaman Admin

**Files:**
- Create: `frontend/src/views/AdminView.vue`, `frontend/src/components/admin/AdminSettings.vue`, `AdminMasterData.vue`, `AdminVouchers.vue`, `AdminUsers.vue`

**Interfaces:**
- Consumes: endpoint Task 4 dan endpoint ops yang sudah ada (`/ops/overview`, `/ops/zones`, `/ops/rates`, `/ops/badge-rules`, `/ops/impact-methods`, `/offers`, `/payouts/:id/resolve`, `/deposits/:id/assign`, `/merchant/settlements/:id/pay`).
- Tab diatur lewat `?tab=`: `beranda | setoran | penarikan | voucher | pengaturan | master | pengguna`.

- [ ] **Step 1: Implementasi tab.**
  - **Beranda:** KPI dari `/ops/overview` + kartu simulasi margin.
  - **Setoran:** tabel `/admin/deposits` dengan filter status, plus penugasan kurir.
  - **Penarikan:** antrean payout dengan tombol proses, bayar, dan gagal.
  - **Voucher:** validasi/pakai QR, daftar voucher, dan pembayaran settlement mitra.
  - **Pengaturan:** form harga beli/L dan poin/L per titik (membuat `rate_plan` baru mulai sekarang), penarikan minimal, ambang badge (membuat `badge_rule` versi baru), harga jual pabrik, faktor air dan CO₂ (membuat `impact_method` versi baru). Di atas form ada catatan tetap: "Perubahan hanya berlaku untuk transaksi berikutnya. Setoran lama tetap memakai harga saat itu."
  - **Data master:** sub-bagian Titik pengumpulan (nama, alamat, aktif), Reward (nama, mitra + tambah mitra, deskripsi, harga poin, stok, aktif), dan Akun staf (buat kurir/admin).
  - **Pengguna & Audit:** cari pengguna, aktif/nonaktifkan akun, log aktivitas terbaru.
- [ ] **Step 2:** `vue-tsc -b --noEmit` bersih; `pnpm --dir frontend build` sukses.
- [ ] **Step 3: Verifikasi di browser** sebagai `admin@`:
  - Ubah penarikan minimal ke 30000. Login `siti@` dan ajukan 25000 → muncul pesan penarikan minimal.
  - Tambah titik pengumpulan dan reward baru → muncul di `/katalog` dan pilihan setor.
  - Buat akun kurir → bisa login.
  - Cek dark mode tiap tab, dan tidak ada error di konsol.
- [ ] **Step 4:** Commit `feat(ui): halaman Admin dengan pengaturan dan data master`.

---

### Task 8: Rilis

- [ ] **Step 1:** `pnpm --dir backend test`, `pnpm --dir backend exec tsc --noEmit`, `pnpm --dir frontend build` → semua lulus.
- [ ] **Step 2:** `git push origin main`. Render melakukan deploy otomatis. Migrasi `JelantahKu_Settings.sql` berjalan sekali di Neon karena `app_setting` belum ada.
- [ ] **Step 3:** Catat untuk pengguna: akun Neon lama yang berperan merchant/staf kini menjadi Rumah Tangga. Admin pertama di Neon tetap Admin.
