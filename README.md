# JelantahKu v2 (Vue.js 3 + Vite · Express.js 5 + Node.js · Neon PostgreSQL · Render)

Versi baru JelantahKu yang berdiri terpisah di folder `jelantahku-v2/` tanpa menghapus versi Next.js lama.

## Arsitektur
- **Frontend**: Vue.js 3 + Vite + TypeScript + Pinia + Vue Router 4 + Tailwind CSS v4
- **Backend**: Express.js 5 + Node.js + JWT (`JWT_SECRET`) + Cookie/Bearer Auth
- **Database**: PostgreSQL di **Neon** (`DATABASE_URL` dengan SSL otomatis), dengan fallback lokal PGlite jika `DATABASE_URL` kosong saat pengembangan
- **Hosting**: **Render** (`render.yaml` Blueprint)
- **Fitur Unggulan**: **Dashboard Penggunaan Interaktif untuk seluruh 9 Role** (`Operator`, `Petugas Lapangan`, `Rumah Tangga`, `Pemilik UMKM Kuliner`, `Staf Dapur UMKM`, `Merchant Mitra`, `Fasilitas Biofuel`, `Keuangan`, `Penelaah LCA`) lengkap dengan animasi angka, sparkline, grafik tren area interaktif, donut chart, dan radial gauge.

## Menjalankan Secara Lokal
```bash
cd jelantahku-v2
pnpm dev
```
- Backend Express 5: `http://localhost:4000`
- Frontend Vue 3 + Vite: `http://localhost:5173`

## Deploy ke Render + Neon PostgreSQL
1. Buat database PostgreSQL di [Neon](https://neon.tech) dan salin `DATABASE_URL` (dengan `?sslmode=require`).
2. Hubungkan repo ke [Render](https://render.com) menggunakan Blueprint `jelantahku-v2/render.yaml`.
3. Isi variabel `DATABASE_URL` di dashboard Render (`JWT_SECRET` otomatis dibuat oleh Render).
4. Skema `JelantahKu_PostgreSQL.sql` & `JelantahKu_Auth.sql` akan dimigrasi otomatis saat server pertama kali menyala!
