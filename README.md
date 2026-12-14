# 🌿 JelantahKu v2 — Platform Ekonomi Sirkular Minyak Jelantah

**JelantahKu v2** adalah platform web modern untuk mengelola ekosistem daur ulang minyak jelantah (Used Cooking Oil / UCO) dari dapur rumah tangga dan UMKM kuliner hingga fasilitas pengolahan biofuel — dengan insentif ganda (**Saldo Rupiah + Green Points**), pelacakan buku besar (*append-only ledger*), serta analitik khusus untuk setiap peran.

---

## 👥 Tugas Kelompok 4 — Tim 4

| No | Nama Anggota | NIM |
| :-: | --- | --- |
| 1 | **Hafizul Hanif** | `23367025` |
| 2 | **Wandi Akbar Zein** | `23367053` |
| 3 | **Dea Anantha Putri** | `23367011` |
| 4 | **Muhammad Ikhwan Alwavy** | `24367018` |
| 5 | **Gian Agra Prana** | `23367022` |

---

## 🛠️ Tech Stack

| Lapisan | Teknologi |
| --- | --- |
| **Frontend** | Vue.js 3, Vite 6, TypeScript, Tailwind CSS v4, Pinia, Vue Router 4, Lucide Icons |
| **Backend** | Express.js 5, Node.js, TypeScript, HS256 JWT (`JWT_SECRET`), Helmet, CORS, QRCode |
| **Database** | PostgreSQL di **Neon** (`pg` pool + SSL), dengan fallback lokal **PGlite** untuk pengembangan & pengujian tanpa setup |
| **Hosting** | **Render** (Single Node Web Service menyajikan API `/api/*` + build produksi Vue SPA) |
| **Testing** | Vitest + Supertest |

---

## ✨ Fitur Utama

### 1. Dashboard Penggunaan Khusus per Peran (`/dashboard`)
Setiap peran mendapatkan tata letak, warna tema, dan metrik analitik yang disesuaikan:
- **Penyetor Rumah Tangga**: Total jelantah terkumpul, saldo rupiah, Green Points, dampak air bersih & CO₂e, grafik tren 6 bulan, status setoran, **Konversi Dampak Nyata** (galon air minum, pohon/tahun, km biodiesel), dan **Sertifikat Dampak HD PNG**.
- **UMKM Kuliner**: Analitik setoran dapur usaha, dompet bisnis terpisah, manajemen staf dapur (`/usaha`), dan status sertifikasi **Green Badge** publik.
- **Petugas Lapangan**: Tugas penjemputan aktif, total volume dijemput, tingkat keberhasilan rute, rata-rata muatan armada, dan radial performance gauges (`/petugas`).
- **Merchant Mitra UMKM**: Promo aktif, jumlah voucher QR tervalidasi, nilai penggantian (settlement), rasio konversi scan, dan kasir validasi QR (`/merchant`).
- **Operator & Admin**: Pusat komando Kota Padang — total serapan global, antrean penugasan petugas, pengguna aktif, batch pengiriman biofuel, antrean payout keuangan, serta ekspor rekonsiliasi CSV (`/operasional`).

### 2. Alur Ekonomi Sirkular End-to-End
- **Pesan Penjemputan (`/setor/baru`)**: Cek tarif wilayah aktif, pilih slot tersedia (dengan penguncian kapasitas transaksional `FOR UPDATE`), dan masukkan alamat privat.
- **Pengukuran Volumetrik & Kredit Otomatis**: Petugas mengukur langsung dalam liter → penyetor menyetujui hasil ukur → fungsi PostgreSQL `credit_deposit()` mengkreditkan saldo rupiah & Green Points secara atomik ke buku besar `wallet_entry` (*append-only*).
- **Dompet & Voucher QR (`/dompet`, `/katalog`)**: Pengajuan pencairan dana (*payout*) serta penukaran Green Points menjadi **Voucher QR bertanda tangan HMAC** yang divalidasi sekali pakai oleh merchant.
- **Fasilitas Pengolah Biofuel (`/fasilitas`)**: Alokasi batch pengiriman UCO (`biodiesel` / `bioavtur`), pencatatan liter diterima/ditolak, dan penyimpanan bukti tanda terima digital.

### 3. Fitur Interaktif & Pengalaman Pengguna (UI/UX)
- **🤖 JelaBot AI (Floating Chat Kanan Bawah)**: Asisten interaktif yang terhubung langsung ke PostgreSQL (`POST /api/chat`) untuk cek tarif per liter, simulasi insentif & dampak (`"Hitung 15 liter jelantah"`), cek saldo/poin, status setoran, dan promo UMKM aktif.
- **🏆 Papan Peringkat Pahlawan Sirkular (`/leaderboard`)**: Podium Top 3 kontributor Rumah Tangga & UMKM Kuliner dengan filter kategori dan lencana tier (`Eco Starter`, `Penjaga Sungai`, `Pahlawan Sirkular`, `Juara Biofuel`).
- **🏅 Kartu Sertifikat Dampak HD PNG (`1200×630`)**: Render langsung di browser via HTML5 Canvas untuk dibagikan ke WhatsApp, Instagram, atau LinkedIn dalam 1 klik, dilengkapi notifikasi toast & animasi eco-confetti ringan.
- **⌨️ Quick Command Palette (`Ctrl + K` / `⌘K`)**: Navigasi cepat ke seluruh halaman dan panel sesuai hak akses menggunakan keyboard.
- **⚡ Ringan & 60fps**: Animasi GPU-only (`transform` & `opacity`) dengan ukuran bundle produksi ±77 kB JS (gzip).

### 4. Keamanan Produksi
- Autentikasi **HS256 JWT** berbasis `JWT_SECRET` (mendukung `httpOnly` cookie dan `Authorization: Bearer <token>`) yang diverifikasi terhadap tabel sesi aktif `app_session`.
- Hashing kata sandi menggunakan `crypto.scryptSync` + salt acak & perbandingan `timingSafeEqual`.
- Perlindungan `helmet`, rate limiting percobaan login, dan penonaktifan otomatis endpoint `/api/seed` serta `/api/auth/demo-accounts` (`404`) saat `NODE_ENV=production`.
- Trigger database PostgreSQL mencegah perubahan atau penghapusan pada `wallet_entry` dan `audit_event`.

---

## 📁 Struktur Direktori

```text
jelantahku-v2/
├── backend/
│   ├── sql/
│   │   ├── JelantahKu_PostgreSQL.sql   # Skema utama, trigger append-only & credit_deposit()
│   │   └── JelantahKu_Auth.sql         # Tabel credential & app_session
│   ├── src/
│   │   ├── lib/                        # db.ts (Neon/PGlite), domain, crud, auth, jwt, role-analytics, chat-assistant
│   │   ├── middleware/auth.ts          # Verifikasi JWT Cookie / Bearer
│   │   ├── routes/api.ts               # Seluruh endpoint REST API Express 5
│   │   ├── app.ts                      # Express 5 app + SPA static serving
│   │   ├── index.ts                    # Entry point server
│   │   ├── api.test.ts                 # Uji integrasi HTTP Express 5 (Supertest)
│   │   └── role-analytics.test.ts      # Uji JWT & mesin analitik seluruh peran
│   └── .env.example                    # Template variabel lingkungan (tanpa rahasia)
├── frontend/
│   ├── public/images/                  # Logo resmi & ilustrasi JelantahKu
│   └── src/
│       ├── components/                 # BrandLogo, Navbar, Charts SVG, FloatingChatWidget, CommandPalette, Toast, Certificate
│       ├── views/                      # Home, Login, RoleDashboard, DepositNew, Wallet, Catalog, Leaderboard, RolePanels
│       ├── stores/                     # Pinia stores (auth, toast)
│       └── router/                     # Vue Router 4 + navigation guard
├── render.yaml                         # Blueprint deploy otomatis Render
└── package.json                        # Skrip monorepo (dev, build, start, test)
```

---

## 🚀 Menjalankan Secara Lokal

### Prasyarat
- **Node.js** v20+ (disarankan v22/v24)
- **pnpm** v9+ (atau `npm`)

### Instalasi & Jalankan
```bash
# 1. Install dependensi
pnpm install
pnpm --dir backend install
pnpm --dir frontend install

# 2. Jalankan backend (port 4000) & frontend (port 5173) bersamaan
pnpm dev
```
- **Frontend Vue 3 (Vite)**: `http://localhost:5173`
- **Backend Express 5 API**: `http://localhost:4000`
- *(Secara lokal tanpa `DATABASE_URL`, backend otomatis menggunakan PGlite tertanam di `.data/`).*

### Menjalankan di Port / Host Berbeda (Opsional)
```powershell
$env:PORT="4001"
$env:VITE_PORT="5174"
$env:VITE_PROXY_TARGET="http://127.0.0.1:4001"
pnpm dev
```

---

## 🧪 Panduan Uji Coba (Testing)

### A. Uji Otomatis (Vitest + Supertest)
Menjalankan pengujian integrasi Express 5, validasi token HS256 JWT (`JWT_SECRET`), analitik seluruh peran, dan JelaBot AI:
```bash
pnpm --dir backend test
```
Hasil yang diharapkan: seluruh suite di `src/api.test.ts` dan `src/role-analytics.test.ts` lulus (`PASS`).

### B. Verifikasi Build Produksi
```bash
pnpm --dir frontend build
pnpm --dir backend build
```

### C. Skenario Uji Coba Manual End-to-End (UAT)
Lakukan checklist berikut untuk menguji seluruh alur aplikasi di lingkungan lokal maupun produksi Render:

1. **Kesehatan Sistem & Database**
   - Buka `/api/health` → pastikan `"ok": true` dan `"database": "neon-postgres"` (di produksi).
2. **Registrasi & Autentikasi JWT (`/masuk`)**
   - Uji tab **Daftar Baru** dengan email baru (minimal kata sandi 8 karakter) → verifikasi otomatis masuk ke `/dashboard`.
   - Uji **Keluar** lalu **Masuk Akun** kembali dengan email & kata sandi yang baru dibuat.
3. **Alur Penyetor (`/setor/baru` → `/dashboard` → `/dompet`)**
   - Pilih wilayah layanan, masukkan volume ≥ minimum, pilih slot tersedia, isi alamat, lalu klik **Kunci Slot Penjemputan**.
   - Buka `/dashboard` → klik **Sertifikat PNG** → verifikasi unduhan file gambar `1200×630` HD PNG & animasi eco-confetti.
4. **Alur Operasional & Petugas Lapangan (`/operasional` → `/petugas`)**
   - Masuk sebagai **Operator** → di `/operasional`, tugaskan setoran berstatus `requested` ke **Petugas Lapangan**.
   - Masuk sebagai **Petugas** → di `/petugas`, klik **Mulai Perjalanan (En Route)** lalu masukkan liter diserahkan & diterima (**Simpan Hasil Ukur**).
   - Kembali ke akun **Penyetor** → di `/setor/baru`, klik **Setujui & Kreditkan** → verifikasi saldo Rupiah & Green Points di `/dompet` langsung bertambah.
5. **Alur Promo & Voucher QR (`/katalog` → `/dompet` → `/merchant`)**
   - Di `/katalog`, tukar Green Points untuk salah satu promo UMKM.
   - Di `/dompet`, verifikasi kode QR & token voucher muncul.
   - Masuk sebagai **Merchant Mitra** → di `/merchant`, tempel token QR → klik **Cek Validitas** lalu **Konfirmasi Pakai**.
6. **Alur Pencairan Saldo (Payout) & Ekspor CSV (`/dompet` → `/operasional`)**
   - Di `/dompet`, ajukan pencairan saldo (nominal ≤ saldo tersedia) → saldo berpindah ke *Saldo Tertahan*.
   - Masuk sebagai **Operator / Keuangan** → di `/operasional`, klik **Tandai Paid** pada antrean payout, dan uji tombol **Unduh CSV Rekonsiliasi**.
7. **Fitur Interaktif Tambahan**
   - Klik logo **JelaBot AI** di pojok kanan bawah → coba kirim `"Cek tarif per liter"` dan `"Hitung 15 liter jelantah"`.
   - Tekan **`Ctrl + K`** (atau klik tombol `Ctrl K` di Navbar) → ketik `"Peringkat"` dan tekan `Enter` untuk berpindah ke `/leaderboard`.

---

## ☁️ Panduan Deploy (Neon PostgreSQL + Render)

1. **Database di Neon** (https://console.neon.tech):
   - Buat project PostgreSQL (region disarankan: `ap-southeast-1` / Singapore).
   - Salin **Connection String** (`postgresql://...?sslmode=require`). Skema database akan otomatis dimigrasi saat server pertama kali berjalan.
2. **Web Service di Render** (https://dashboard.render.com):
   - Hubungkan repositori GitHub ini (bisa via **New + → Blueprint** memakai `render.yaml`, atau **New + → Web Service**).
   - **Region**: `Singapore (Southeast Asia)`
   - **Build Command**:
     ```bash
     npm install --include=dev --prefix frontend && npm run build --prefix frontend && npm install --include=dev --prefix backend && npm run build --prefix backend
     ```
   - **Start Command**:
     ```bash
     node backend/dist/index.js
     ```
   - **Environment Variables** (jangan pernah commit nilai rahasia ke Git):
     - `NODE_ENV` = `production`
     - `DATABASE_URL` = *(Connection String dari Neon)*
     - `JWT_SECRET` = *(string acak kuat minimal 32 karakter)*
     - `VOUCHER_SIGNING_KEY_V1` = *(string acak kuat minimal 32 karakter)*

---

## 📄 Lisensi
Proyek ini dikembangkan untuk inisiatif ekonomi sirkular pengelolaan minyak jelantah **JelantahKu**.

<!-- pair update -->
