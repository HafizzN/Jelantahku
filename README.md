# JelantahKu — Setor Minyak Jelantah, Dapat Saldo dan Poin

JelantahKu adalah aplikasi web yang menghubungkan rumah tangga dan UMKM kuliner pemilik minyak goreng bekas (minyak jelantah) dengan kurir pengumpul dan fasilitas pengolah biofuel. Setiap liter yang lolos pengukuran langsung menjadi **saldo rupiah** yang bisa dicairkan dan **poin** yang bisa ditukar dengan reward.

Proyek Akhir mata kuliah **DGT1.62.7009 Pengembangan Web** · Kelompok 4 · Program Studi Bisnis Digital, Fakultas Ekonomi dan Bisnis, Universitas Negeri Padang · 2026.

| | |
| --- | --- |
| **Aplikasi live** | https://jelantahku.tech (cadangan: https://jelantahku.onrender.com) |
| **Cek kesehatan server** | https://jelantahku.onrender.com/api/health |
| **Status versi** | Versi final untuk Proyek Akhir. Commit yang dikumpulkan dicantumkan di laporan akhir. |
| **Kredensial evaluasi** | Dicantumkan di laporan akhir, tidak di repositori publik ini. |

> Hosting memakai paket gratis Render. Jika aplikasi belum dibuka beberapa saat, permintaan pertama bisa memerlukan sekitar 1 menit untuk menyalakan server.

---

## 1. Masalah, Target Pengguna, dan Tiga Pilar

### Masalah
- Minyak jelantah dari dapur rumah tangga dan UMKM sering dibuang ke saluran air atau tanah sehingga mencemari lingkungan dan menyumbat saluran.
- Warga tidak tahu ke mana harus menyetor, dan tidak ada imbalan yang jelas untuk memilah minyak bekas.
- Pengepul sulit menelusuri asal, volume, dan tujuan akhir minyak, sehingga dampaknya tidak dapat diukur.

### Target pengguna
| Peran | Siapa |
| --- | --- |
| Rumah Tangga | Warga yang ingin menyetor minyak jelantah dan mendapat imbalan |
| UMKM | Usaha kuliner yang rutin menghasilkan minyak jelantah dan ingin mendapat Lencana Hijau |
| Kurir | Petugas yang menjemput dan mengukur minyak di lokasi penyetor |
| Fasilitas | Pengolah biodiesel/bioavtur yang menerima batch minyak |
| Admin | Pengelola operasional, keuangan, reward, dan pengaturan sistem |

### Ringkasan tiga pilar
| Pilar | Wujud di JelantahKu |
| --- | --- |
| **Teknologi** | REST API Express + PostgreSQL yang terhubung penuh ke antarmuka Vue; login dengan hash kata sandi scrypt dan token JWT; hak akses 5 peran diperiksa di server; saldo dicatat di buku besar yang tidak bisa diubah; 73 endpoint REST API; 41 tes otomatis. |
| **Bisnis** | Operator membeli minyak dari penyetor dengan tarif per liter lalu menjual ke fasilitas biofuel. Pendapatan berasal dari selisih harga jual dan harga beli; Admin dapat melihat margin per liter di panel Admin. Biaya utama: insentif penyetor, penjemputan, penggantian voucher mitra, dan pencairan. |
| **Sosial** | Warga dan UMKM mendapat penghasilan tambahan dari limbah. Indikator yang dicatat: liter terkumpul, liter diterima fasilitas, jumlah penyetor aktif, estimasi air terlindungi, dan estimasi emisi CO₂e yang dihindari. |

**Kejujuran data:** data di situs live adalah **data simulasi** untuk demonstrasi, bukan hasil operasi lapangan. Angka dampak air dan karbon adalah **estimasi** dari faktor yang tercatat di tabel `impact_method`, bukan hasil pengukuran langsung.

---

## 2. Fitur Utama per Peran

Peran ditentukan otomatis dari keanggotaan akun (`backend/src/lib/roles.ts`). Semua batasan diperiksa di backend: akses tanpa hak dijawab **HTTP 403**.

| Peran | Fitur | Halaman |
| --- | --- | --- |
| **Pengunjung** | Beranda dan dampak publik, papan peringkat, katalog reward, cek zona dan jadwal, verifikasi lencana, asisten JelaBot, daftar dan masuk | `/`, `/leaderboard`, `/katalog`, `/masuk` |
| **Rumah Tangga** | Pesan penjemputan, setujui atau tolak hasil ukur kurir, lihat saldo dan poin, ajukan pencairan, tukar poin menjadi voucher | `/dashboard`, `/setor/baru`, `/dompet`, `/katalog` |
| **UMKM** | Semua fitur Rumah Tangga atas nama usaha, ditambah panel usaha dan progres Lencana Hijau | `/usaha`, `/setor/baru`, `/dompet` |
| **Kurir** | Daftar tugas penjemputan, tandai dalam perjalanan atau gagal, catat liter diterima dan ditolak beserta alasannya | `/kurir` |
| **Fasilitas** | Lihat batch yang masuk, terima batch dan catat volume, kelola tangki penampungan | `/fasilitas` |
| **Admin** | Tugaskan kurir; kelola zona, tarif, dan slot; buat batch pengiriman; proses pencairan; kelola reward dan validasi voucher; pengaturan bisnis berversi; data master mitra dan akun staf; log audit; margin; ekspor laporan CSV | `/admin`, `/kurir`, `/fasilitas` |

Akun staf (Admin, Kurir, Fasilitas) **tidak bisa** menyetor atau memakai dompet agar tidak ada konflik kepentingan.

### Alur bisnis utama (sampai status akhir)
```
Penyetor memesan  →  Admin menugaskan kurir  →  Kurir dalam perjalanan  →  Kurir mengukur
   (requested)          (assigned)               (en_route)               (awaiting_approval)

→  Penyetor menyetujui  →  saldo dan poin masuk  →  minyak dikirim dalam batch  →  Fasilitas menerima
       (credited)             (wallet_entry)            (shipment)                    (received)
```

---

## 3. Menjalankan di Komputer Lokal

### Prasyarat
- Node.js 20 atau lebih baru
- pnpm 9 atau lebih baru (`npm install -g pnpm`)
- Tidak perlu memasang PostgreSQL. Tanpa `DATABASE_URL`, backend otomatis memakai **PGlite** (PostgreSQL tertanam) di folder `backend/.data/`.

### Langkah
```bash
# 1. Ambil kode
git clone https://github.com/HafizzN/Jelantahku.git
cd Jelantahku

# 2. Pasang dependensi
pnpm install
pnpm --dir backend install
pnpm --dir frontend install

# 3. Buat file konfigurasi dari template
cp backend/.env.example backend/.env      # Windows PowerShell: Copy-Item backend/.env.example backend/.env

# 4. (Opsional) isi data contoh untuk dicoba
pnpm --dir backend seed

# 5. Jalankan backend dan frontend sekaligus
pnpm dev
```
- Frontend: http://localhost:5173
- Backend API: http://localhost:4000 (cek http://localhost:4000/api/health)

### Konfigurasi lingkungan (`backend/.env`)
File `.env` asli **tidak pernah** di-commit (sudah tercantum di `.gitignore`). Gunakan `backend/.env.example` sebagai template:

| Variabel | Fungsi | Contoh lokal |
| --- | --- | --- |
| `PORT` | Port server backend | `4000` |
| `NODE_ENV` | `development` atau `production`. Di produksi, endpoint data contoh dimatikan. | `development` |
| `CORS_ORIGIN` | Alamat frontend yang boleh memanggil API | `http://localhost:5173` |
| `DATABASE_URL` | Koneksi PostgreSQL (Neon). Kosongkan untuk memakai PGlite lokal. | *(kosong)* |
| `JWT_SECRET` | Kunci tanda tangan token login, minimal 32 karakter acak | *(isi sendiri)* |
| `VOUCHER_SIGNING_KEY_V1` | Kunci HMAC untuk token voucher | *(isi sendiri)* |

### Skema database
- PostgreSQL dengan skema `jelantahku`: **28 tabel + 1 view**, dibagi empat modul (Akun & Organisasi, Setoran & Dompet, Reward & Voucher, Distribusi & Dampak).
- File SQL ada di [`backend/sql/`](backend/sql) dan dijalankan otomatis saat server menyala:

| File | Isi |
| --- | --- |
| `JelantahKu_PostgreSQL.sql` | Tabel inti, view `wallet_balance`, trigger append-only, fungsi `credit_deposit()` |
| `JelantahKu_Auth.sql` | `credential` (email + hash kata sandi) dan `app_session` |
| `JelantahKu_Settings.sql` | `app_setting` berversi dan alamat titik jemput |
| `JelantahKu_Facility.sql` | `facility_tank` untuk tangki penampungan |
| `JelantahKu_TankReceipt.sql` | Kolom `facility_receipt.tank_id`: batch yang diterima dicatat masuk ke tangki tertentu |

- Data contoh dibuat dengan `pnpm --dir backend seed` (`backend/src/scripts/seed.ts`). **Jangan jalankan seed ke database produksi.**
- ERD lengkap ([`database/ERD.md`](database/ERD.md)) dan kamus tabel ([`database/KAMUS_DATA.md`](database/KAMUS_DATA.md)) ada di folder [`database/`](database).
- Daftar 73 endpoint REST API ada di [`docs/API.md`](docs/API.md); hasil pengujian lengkap di [`docs/PENGUJIAN.md`](docs/PENGUJIAN.md).

### Pengujian
```bash
pnpm --dir backend test                       # 41 tes otomatis (Vitest + Supertest)
pnpm --dir frontend build                     # typecheck + build produksi frontend
pnpm --dir backend build                      # typecheck + build backend
```
Jika semua file tes dijalankan sekaligus di Windows dan muncul galat `ERR_IPC_CHANNEL_CLOSED`, jalankan per file, misalnya `pnpm --dir backend exec vitest run src/api.test.ts --pool=threads`.

### Deploy (Render + Neon)
- Database: Neon PostgreSQL. Salin connection string ke variabel `DATABASE_URL` di Render.
- Aplikasi: satu Web Service Render dari `render.yaml`. Backend menyajikan API `/api/*` sekaligus hasil build Vue.
- Variabel produksi diisi di dashboard Render (`NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `VOUCHER_SIGNING_KEY_V1`), bukan di repositori.

### Struktur folder
```text
Jelantahku/
├── backend/            # API Express 5 + TypeScript
│   ├── sql/            # Skema dan migrasi PostgreSQL
│   ├── src/routes/     # Endpoint REST (api.ts, admin.ts)
│   ├── src/lib/        # Logika bisnis, peran, autentikasi, koneksi DB
│   ├── src/*.test.ts   # Tes otomatis
│   └── .env.example    # Template variabel lingkungan tanpa rahasia
├── frontend/           # Antarmuka Vue 3 + Vite
│   ├── src/views/      # Halaman
│   ├── src/components/ # Komponen UI
│   └── public/         # Gambar, ikon, logo
├── database/           # ERD dan dokumentasi basis data
├── docs/               # Dokumentasi API, pengujian, dan tangkapan layar
├── render.yaml         # Konfigurasi deploy Render
└── package.json        # Skrip gabungan (dev, build, start, test)
```

### Teknologi
| Lapisan | Teknologi |
| --- | --- |
| Frontend | Vue 3, Vite, TypeScript, Vue Router, Pinia, Tailwind CSS, lucide-vue-next |
| Backend | Node.js, Express 5, TypeScript, Helmet, CORS, cookie-parser, qrcode |
| Database | PostgreSQL (Neon) di produksi, PGlite di lokal |
| Pengujian | Vitest, Supertest |
| Hosting | Render (aplikasi), Neon (database) |

---

## 4. Anggota Tim

| No | Nama | NIM | Username GitHub | Pembagian Tugas |
| :-: | --- | --- | --- | --- |
| 1 | Hafizul Hanif (Ketua) | 23367025 | [@HafizzN](https://github.com/HafizzN) | Backend dan frontend: menyatukan Vue, API Express, dan PostgreSQL; logika setoran, dompet, voucher, dan distribusi; hak akses 5 peran dan halaman Admin; deploy, README |
| 2 | Wandi Akbar Zein | 23367053 | [@zein-phn](https://github.com/zein-phn) | Backend dan database: chatbot JelaBot, konfigurasi deploy Render, keamanan endpoint produksi, logo JelantahKu |
| 3 | Dea Anantha Putri | 23367011 | [@deaanantha369-star](https://github.com/deaanantha369-star) | Frontend dan uji pengguna: palet warna dan tampilan antarmuka, paket ikon, halaman Profil Tim, uji coba bersama pengguna |
| 4 | Muhammad Ikhwan Alwavy | 24367018 | [@Sirikhwan15](https://github.com/Sirikhwan15) | Riset ide dan fitur: riset masalah minyak jelantah, papan peringkat dan sertifikat dampak, dasbor setiap peran |
| 5 | Gian Agra Prana | 23367022 | [@gianagra](https://github.com/gianagra) | CSS dan pengujian: desain ulang tampilan, mode gelap dan terang, uji tampilan responsif |

**Catatan riwayat commit:** pada tahap awal (28 November – 10 Desember 2026) anggota bekerja bergantian di laptop ketua karena belum memahami alur kolaborasi GitHub. Commit pada periode itu sudah diatribusikan ke akun anggota yang mengerjakannya. Sejak 14 Desember 2026 setiap anggota melakukan commit dari akun GitHub masing-masing.

---

## 5. Transparansi Penggunaan AI dan Lisensi Aset

### Penggunaan AI
| Alat | Ruang lingkup bantuan |
| --- | --- |
| Claude Code (Anthropic) | Perancangan skema dan alur, penulisan dan perapian kode backend serta frontend, debugging, penulisan tes, dokumentasi, dan diagram (ERD, flowchart) |

**Metode verifikasi:**
- 41 tes otomatis backend (`pnpm --dir backend test`), termasuk tes hak akses setiap peran, ditambah 30 skenario black-box API dan 11 uji tampilan ([`docs/PENGUJIAN.md`](docs/PENGUJIAN.md)).
- Typecheck dan build produksi frontend dan backend sebelum setiap deploy.
- Uji manual alur penuh: pesan setoran → kurir mengukur → penyetor menyetujui → saldo masuk → pencairan dan penukaran voucher → batch diterima fasilitas.
- Setiap anggota mempelajari dan menjelaskan bagian kode yang menjadi tanggung jawabnya.

**Pernyataan:** seluruh anggota memahami alur program, logika bisnis, dan kode yang dihasilkan dengan bantuan AI, serta bertanggung jawab penuh atas kebenarannya.

### Lisensi pustaka dan aset
| Aset | Sumber | Lisensi |
| --- | --- | --- |
| Vue, Vue Router, Pinia, Vite | vuejs.org, vitejs.dev | MIT |
| Express, Helmet, CORS, cookie-parser, pg | npmjs.com | MIT |
| PGlite (`@electric-sql/pglite`) | electric-sql.com | Apache-2.0 / PostgreSQL License |
| Tailwind CSS | tailwindcss.com | MIT |
| lucide-vue-next (ikon) | lucide.dev | ISC |
| qrcode | npmjs.com/package/qrcode | MIT |
| Vitest, Supertest | vitest.dev, npmjs.com | MIT |
| Font Plus Jakarta Sans | Google Fonts | SIL Open Font License 1.1 |
| Ikon PNG di `frontend/public/icons` | [Icons8](https://icons8.com) | Lisensi gratis Icons8 dengan atribusi |
| Gambar, ilustrasi, maskot JelaBot, dan logo di `frontend/public/images` | Dibuat sendiri oleh tim JelantahKu | Milik tim, untuk keperluan akademik |
| Foto anggota di `frontend/public/images/tim` | Dokumentasi anggota tim | Dipakai dengan izin anggota |

Kode JelantahKu dibuat untuk keperluan akademik Proyek Akhir Pengembangan Web, Universitas Negeri Padang, 2026.
