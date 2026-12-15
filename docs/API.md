# REST API JelantahKu

Total **73 endpoint**, semuanya JSON di bawah `/api` (dibaca dari `backend/src/routes/api.ts` dan `admin.ts`).

- **Login:** `POST /api/auth/login` mengirim token JWT dalam cookie httpOnly. Kolom *Login* = `ya` berarti tanpa cookie server membalas **401**.
- **Hak akses per peran** (rumah tangga, UMKM, kurir, fasilitas, admin) diperiksa di server. Peran yang salah dibalas **403**, misalnya hanya admin yang bisa menugaskan kurir dan hanya kurir yang ditugaskan yang bisa mengukur. Diuji di `backend/src/roles.test.ts`.
- Semua rute `/api/admin/*` hanya untuk peran admin.
- Galat validasi dibalas **400** dengan pesan bahasa Indonesia, contohnya pencairan di bawah minimum.

## Umum (9)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/health` | tidak | Status server dan basis data |
| GET | `/api/dashboard` | tidak | Ringkasan publik (liter terkumpul, dampak) |
| GET | `/api/leaderboard` | tidak | Peringkat penyetor |
| GET | `/api/seed` | tidak | Isi data demo (mati di produksi, balas 404) |
| POST | `/api/seed` | tidak | Isi data demo (mati di produksi, balas 404) |
| GET | `/api/badge/:code` | tidak | Verifikasi lencana hijau UMKM |
| GET | `/api/usage-dashboard` | ya | Dasbor sesuai peran |
| POST | `/api/chat` | tidak | Tanya JelaBot |
| GET | `/api/export` | ya | Unduh data CSV |

## Autentikasi (6)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/auth/demo-accounts` | tidak | Daftar akun demo untuk tombol masuk cepat |
| GET | `/api/auth/me` | tidak | Akun yang sedang masuk |
| POST | `/api/auth/register` | tidak | Daftar akun rumah tangga atau UMKM |
| POST | `/api/auth/login` | tidak | Masuk, mengirim cookie token |
| POST | `/api/auth/logout` | tidak | Keluar |
| PATCH | `/api/auth/profile` | ya | Ubah profil |

## Setoran (13)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/booking/options` | tidak | Titik, slot, dan tarif untuk formulir setor |
| POST | `/api/booking/check` | tidak | Cek estimasi sebelum memesan |
| GET | `/api/deposits` | ya | Daftar setoran sesuai peran |
| POST | `/api/deposits` | ya | Pesan penjemputan |
| PATCH | `/api/deposits/:id` | ya | Ubah pesanan yang belum dijemput |
| POST | `/api/deposits/:id/cancel` | ya | Batalkan setoran |
| POST | `/api/deposits/:id/assign` | ya | Tugaskan kurir (admin) |
| POST | `/api/deposits/:id/en-route` | ya | Kurir mulai perjalanan |
| POST | `/api/deposits/:id/fail` | ya | Kurir catat penjemputan gagal |
| POST | `/api/deposits/:id/inspect` | ya | Kurir simpan hasil ukur |
| POST | `/api/deposits/:id/approve` | ya | Penyetor setujui takaran, saldo dikreditkan |
| POST | `/api/deposits/:id/reject` | ya | Penyetor tolak takaran |
| GET | `/api/collector/tasks` | ya | Tugas kurir yang sedang masuk |

## Saldo dan pencairan (3)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/wallet` | ya | Saldo, poin, dan riwayat mutasi |
| POST | `/api/payouts` | ya | Ajukan pencairan |
| POST | `/api/payouts/:id/resolve` | ya | Admin proses pencairan |

## Voucher dan mitra (8)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/offers` | tidak | Katalog voucher |
| POST | `/api/offers` | ya | Tambah voucher (admin) |
| PATCH | `/api/offers/:id` | ya | Ubah voucher (admin) |
| DELETE | `/api/offers/:id` | ya | Hapus voucher (admin) |
| POST | `/api/offers/:id/redeem` | ya | Tukar poin jadi voucher |
| POST | `/api/vouchers/validate` | ya | Validasi voucher di mitra |
| GET | `/api/culinary` | ya | Dasbor UMKM (saldo, lencana, setoran) |
| POST | `/api/merchant/settlements/:id/pay` | ya | Bayar tagihan ke mitra (admin) |

## Pengiriman batch (5)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| POST | `/api/shipments` | ya | Buat batch pengiriman |
| PATCH | `/api/shipments/:id` | ya | Ubah batch |
| DELETE | `/api/shipments/:id` | ya | Hapus batch |
| POST | `/api/shipments/:id/allocate` | ya | Masukkan setoran ke batch |
| POST | `/api/shipments/:id/receive` | ya | Fasilitas terima batch |

## Fasilitas biofuel (5)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/facility/batches` | ya | Batch untuk fasilitas |
| GET | `/api/facility/tanks` | ya | Daftar tanki fasilitas |
| POST | `/api/facility/tanks` | ya | Tambah tanki |
| PATCH | `/api/facility/tanks/:id` | ya | Ubah tanki |
| DELETE | `/api/facility/tanks/:id` | ya | Hapus tanki |

## Operasional (admin) (13)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/ops/overview` | ya | Ringkasan operasional |
| POST | `/api/ops/zones` | ya | Tambah titik jemput |
| PATCH | `/api/ops/zones/:id` | ya | Ubah titik jemput |
| DELETE | `/api/ops/zones/:id` | ya | Hapus titik jemput |
| POST | `/api/ops/rates` | ya | Tambah tarif |
| PATCH | `/api/ops/rates/:id` | ya | Ubah tarif |
| DELETE | `/api/ops/rates/:id` | ya | Hapus tarif |
| POST | `/api/ops/slots` | ya | Tambah slot jadwal |
| PATCH | `/api/ops/slots/:id` | ya | Ubah slot jadwal |
| DELETE | `/api/ops/slots/:id` | ya | Hapus slot jadwal |
| POST | `/api/ops/impact-methods` | ya | Tambah metode hitung dampak |
| POST | `/api/ops/badge-rules` | ya | Tambah aturan lencana |
| POST | `/api/ops/badges/:id/revoke` | ya | Cabut lencana |

## Admin (11)

| Metode | Path | Login | Fungsi |
|---|---|---|---|
| GET | `/api/admin/settings` | admin | Lihat pengaturan bisnis |
| PUT | `/api/admin/settings` | admin | Ubah pengaturan (berlaku untuk transaksi baru) |
| GET | `/api/admin/payouts` | admin | Antrean pencairan |
| GET | `/api/admin/deposits` | admin | Semua setoran |
| GET | `/api/admin/vouchers` | admin | Semua voucher |
| POST | `/api/admin/partners` | admin | Tambah mitra |
| POST | `/api/admin/staff` | admin | Buat akun kurir atau admin |
| GET | `/api/admin/users` | admin | Daftar pengguna |
| PATCH | `/api/admin/users/:id` | admin | Aktifkan atau nonaktifkan akun |
| GET | `/api/admin/audit` | admin | Log aktivitas |
| GET | `/api/admin/margin` | admin | Simulasi margin per liter |

