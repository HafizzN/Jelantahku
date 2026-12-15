# Pengujian JelantahKu

Ringkasan hasil uji versi akhir. Dokumen lengkap (dengan bukti) dilampirkan di laporan akhir.

## Ringkasan

| Jenis pengujian | Jumlah | Lulus | Gagal | Keterangan |
|---|---|---|---|---|
| Tes otomatis (Vitest) | 41 | 41 | 0 | 4 file tes, termasuk 2 tes perbaikan |
| Black-box API per peran | 30 | 30 | 0 | BB-15 lulus setelah perbaikan T-01 |
| Tampilan dan responsif | 11 | 11 | 0 | UI-11 lulus setelah perbaikan T-02 |
| Build dan pemeriksaan tipe | 2 | 2 | 0 | vue-tsc + vite build, tsc backend |

## Lingkungan uji

| Komponen | Keterangan |
|---|---|
| Frontend | Vue 3.5, Vite 6, Vue Router 4, Pinia 3, TypeScript 5.7 |
| Backend | Express 5, TypeScript, JWT HS256 |
| Basis data | PGlite (PostgreSQL tertanam) saat lokal; Neon PostgreSQL di produksi |
| Kerangka tes | Vitest 3 |
| Runtime | Node.js 24, Windows 11 |
| Peramban | Chromium (panel browser Claude), ukuran 1280×800 dan 375×812 |
| Situs produksi | jelantahku.onrender.com dan jelantahku.tech |

Akun uji yang dipakai adalah akun demo lima peran (Rumah Tangga, UMKM, Kurir, Fasilitas, Admin). Kredensial tidak dicantumkan di repositori; dilampirkan terpisah di laporan akhir.

## Metode

| Metode | Cara | Yang diuji |
|---|---|---|
| Tes otomatis (unit dan integrasi) | npx vitest run di folder backend; memakai basis data PGlite sementara | Pemetaan peran, aturan bisnis, endpoint API, hak akses |
| Black-box API | Memanggil API dengan akun tiap peran, membandingkan hasil yang diharapkan dengan hasil sebenarnya | Login, hak akses, alur setoran lengkap, penarikan, fitur publik |
| Pengujian tampilan | Membuka tiap halaman di peramban pada ukuran desktop dan ponsel, memeriksa elemen yang meluap | Tata letak, responsif, interaksi |
| Build dan tipe | npm run build (vue-tsc + vite) dan tsc --noEmit | Kode bisa dikompilasi tanpa galat tipe |

Menjalankan tes otomatis:

```bash
pnpm --dir backend test
```

## Tes otomatis (41)

| No | File | Skenario yang diuji | Hasil |
|---|---|---|---|
| 1 | roles.test.ts | Admin lama (operasional + keuangan + penelaah + kolektor) tetap menjadi Admin dan Kurir | Lulus |
| 2 | roles.test.ts | Anggota keuangan saja dihitung sebagai Admin | Lulus |
| 3 | roles.test.ts | Akun merchant lama dialihkan menjadi Rumah Tangga | Lulus |
| 4 | roles.test.ts | Staf dapur lama dialihkan menjadi Rumah Tangga | Lulus |
| 5 | roles.test.ts | Pemilik usaha kuliner menjadi UMKM | Lulus |
| 6 | roles.test.ts | Anggota pengolah (processor) menjadi Fasilitas | Lulus |
| 7 | roles.test.ts | Organisasi operator nonaktif tidak memberi akses Admin/Kurir | Lulus |
| 8 | roles.test.ts | Akun tanpa dompet pribadi dan tanpa peran tetap Rumah Tangga | Lulus |
| 9 | role-analytics.test.ts | Autentikasi pengguna memakai JWT HS256 yang ditandatangani JWT_SECRET | Lulus |
| 10 | role-analytics.test.ts | Analitik dasbor penggunaan lengkap untuk kelima peran | Lulus |
| 11 | role-analytics.test.ts | Metrik pilot publik dihitung dengan benar | Lulus |
| 12 | api.test.ts | Peringkat hanya memuat penyetor dengan liter terkredit, plus ringkasan komunitas | Lulus |
| 13 | api.test.ts | Peringkat 30 hari, perubahan peringkat, dan bintang minggu ini | Lulus |
| 14 | api.test.ts | Endpoint kesehatan mengembalikan metadata stack Express 5 + Vue 3 | Lulus |
| 15 | api.test.ts | Login menerbitkan JWT HS256 yang valid dan rute terlindungi menolak tanpa login | Lulus |
| 16 | api.test.ts | API dasbor penggunaan untuk kelima peran | Lulus |
| 17 | api.test.ts | Dasbor pilot publik, opsi pemesanan, dan penawaran tersedia | Lulus |
| 18 | api.test.ts | JelaBot menjawab pertanyaan memakai data PostgreSQL | Lulus |
| 19 | api.test.ts | Pendaftaran publik sebagai merchant ditolak | Lulus |
| 20 | api.test.ts | Rute staf dapur UMKM sudah dihapus | Lulus |
| 21 | api.test.ts | Admin dapat memvalidasi voucher, Rumah Tangga tidak | Lulus |
| 22 | api.test.ts | Admin memegang akses keuangan dan penelaah | Lulus |
| 23 | api.test.ts | Kurir, Fasilitas, dan Admin tidak bisa setor atau membuka dompet | Lulus |
| 24 | api.test.ts | Rumah Tangga dan UMKM tetap bisa setor | Lulus |
| 25 | api.test.ts | Fasilitas mengelola tanki miliknya; peran lain ditolak; Admin melihat semua | Lulus |
| 26 | api.test.ts | Tanki penuh ditolak dengan saran tanki lain; isi tanki bertambah saat batch diterima | Lulus |
| 27 | admin.test.ts | Nilai awal: penarikan minimal Rp20.000 dan harga jual pabrik Rp10.000/L | Lulus |
| 28 | admin.test.ts | Penarikan di bawah minimum ditolak tanpa menahan saldo; tepat minimum diterima | Lulus |
| 29 | admin.test.ts | Harga baru tidak mengubah setoran yang sudah dipesan | Lulus |
| 30 | admin.test.ts | Titik pengumpulan menyimpan alamat | Lulus |
| 31 | admin.test.ts | Titik baru tanpa tarif tetap muncul di pengaturan harga | Lulus |
| 32 | admin.test.ts | Dua aturan badge di hari yang sama memakai yang terakhir disimpan | Lulus |
| 33 | admin.test.ts | Semua endpoint admin menolak Rumah Tangga | Lulus |
| 34 | admin.test.ts | Admin mengubah penarikan minimal lewat Pengaturan | Lulus |
| 35 | admin.test.ts | Admin membuat akun kurir yang bisa login sebagai kurir | Lulus |
| 36 | admin.test.ts | Menonaktifkan akun memblokir login; Admin tidak bisa menonaktifkan dirinya sendiri | Lulus |
| 37 | admin.test.ts | Admin menambah mitra reward dan melihat data voucher | Lulus |
| 38 | admin.test.ts | Antrean penarikan hanya berisi yang menunggu, tanpa batas 30 terbaru | Lulus |
| 39 | admin.test.ts | Simulasi margin, daftar setoran, dan log audit | Lulus |
| 40 | api.test.ts | Akun selain penyetor yang menyetujui takaran ditolak 403, bukan 500 (tes perbaikan T-01) | Lulus |
| 41 | api.test.ts | Dompet mengirim minimum penarikan dari Pengaturan Admin (tes perbaikan T-02) | Lulus |

## Black-box API per peran (30)

### Autentikasi dan pendaftaran

| BB-01 | Login dengan email dan kata sandi benar | 200 dan token JWT diterbitkan | 200, token ada | Lulus |
|---|---|---|---|---|
| BB-02 | Login dengan kata sandi salah | Ditolak (401) | 401 INVALID_CREDENTIALS | Lulus |
| BB-03 | Mengakses data tanpa login | Dianggap tamu; data pribadi ditolak 401 | /auth/me → 200, actor = null; /wallet → 401 UNAUTHENTICATED | Lulus |
| BB-04 | Memakai token palsu | Token tidak dikenali; data pribadi ditolak 401 | /auth/me → actor = null; /wallet → 401 UNAUTHENTICATED | Lulus |
| BB-05 | Mendaftar publik sebagai merchant (peran tidak tersedia) | Ditolak (4xx) | 400 INVALID_ACCOUNT_TYPE: Jenis akun hanya Rumah Tangga, UMKM, atau Fasilitas Biofuel | Lulus |
| BB-29 | Pendaftaran akun Rumah Tangga baru | 201 dan token diterbitkan | 201, token ada | Lulus |
| BB-30 | Pendaftaran dengan email yang sudah dipakai | Ditolak (4xx) | 409 EMAIL_EXISTS | Lulus |

### Hak akses per peran

| BB-06 | Login Rumah Tangga mendapat identitas yang benar | Akun Siti Rahmah (Rumah Tangga) | Siti Rahmah (Rumah Tangga) | Lulus |
|---|---|---|---|---|
| BB-07 | Login Kurir mendapat identitas yang benar | Akun Dedi Kurniawan (Kurir) | Dedi Kurniawan (Kurir) | Lulus |
| BB-08 | Kurir membuka dompet penyetor | Ditolak (403) | 403 FORBIDDEN | Lulus |
| BB-09 | Fasilitas mencoba membuat setoran | Ditolak (403) | 403 FORBIDDEN | Lulus |
| BB-11 | Rumah Tangga mencoba menugaskan kurir (tanpa hak) | Ditolak (403) | 403 FORBIDDEN | Lulus |
| BB-19 | Rumah Tangga membuka endpoint admin | Ditolak (403) | 403 FORBIDDEN | Lulus |
| BB-20 | Admin melihat daftar pengguna | 200 dan daftar akun | 200, 25 akun | Lulus |
| BB-24 | Rumah Tangga membuka data tanki fasilitas | Ditolak (403) | 403 FORBIDDEN | Lulus |

### Alur setoran lengkap

| BB-10 | Rumah Tangga memesan jemputan setoran 6 L | 201, setoran tercatat | 201, setoran dibuat | Lulus |
|---|---|---|---|---|
| BB-12 | Admin menugaskan kurir ke setoran | 200, status ditugaskan | 200 | Lulus |
| BB-13 | Kurir menandai dalam perjalanan | 200, status dalam perjalanan | 200 | Lulus |
| BB-14 | Kurir menakar di lokasi (6 L ditawarkan, 5,5 L diterima, 0,5 L ditolak) | 200, status ditakar | 200 | Lulus |
| BB-15 | Akun selain penyetor (Admin) mencoba menyetujui takaran | Ditolak dengan 403 (tidak berhak) | 403 FORBIDDEN: Hanya penyetor yang bisa menyetujui hasil takaran ini (sebelum perbaikan: 500) | Lulus |
| BB-16 | Penyetor menyetujui hasil takaran kurir | 200, status dikreditkan | 200 | Lulus |
| BB-17 | Saldo penyetor bertambah setelah menyetujui takaran | Saldo naik sebesar liter diterima × harga per liter | Rp178.350 → Rp205.850 (+Rp27.500 untuk 5,5 L) | Lulus |
| BB-18 | Persetujuan dikirim dua kali (klik ganda) | Saldo tidak bertambah dua kali | 200, saldo tetap Rp205.850 | Lulus |

### Penarikan, kurir, fasilitas, dan fitur publik

| BB-21 | Penarikan di bawah minimum (Rp5.000) | Ditolak, saldo tidak ditahan | 400 BELOW_MIN_PAYOUT: Penarikan minimal Rp30.000 | Lulus |
|---|---|---|---|---|
| BB-22 | Kurir melihat daftar tugas jemput | 200 dan daftar tugas | 200 | Lulus |
| BB-23 | Fasilitas melihat tanki miliknya | 200 dan daftar tanki | 200, 3 tanki | Lulus |
| BB-25 | Pengunjung membuka papan peringkat | 200 tanpa login | 200 | Lulus |
| BB-26 | Pengunjung membuka katalog penawaran | 200 tanpa login | 200, 14 penawaran | Lulus |
| BB-27 | JelaBot menjawab pertanyaan tarif | 200 dan jawaban berisi tarif | 200, menampilkan tarif resmi per titik | Lulus |
| BB-28 | Pemeriksaan kesehatan server | 200 ok | 200 | Lulus |

## Tampilan dan responsif (11)

| UI-01 | Semua halaman publik tampil tanpa login (Beranda, Katalog, Peringkat, Profil Tim) | Desktop 1280 px | Halaman tampil lengkap, menu sesuai peran tamu | Lulus |
|---|---|---|---|---|
| UI-02 | Profil anggota tim dibuka dari barisan foto; tutup dengan Esc, pindah dengan panah | Desktop | Laci profil kaca (glass) terbuka; Esc menutup; panah berpindah anggota | Lulus |
| UI-03 | Menu bawah ponsel memuat semua halaman lewat tombol Menu | Ponsel 375 px | Lembar menu berisi semua tujuan + mode gelap; tertutup setelah pindah halaman | Lulus |
| UI-04 | Profil Tim di ponsel berupa kartu geser (carousel) | Ponsel 375 px | Kartu tengah berwarna dengan nama dan peran, titik posisi ikut bergeser | Lulus |
| UI-05 | Tujuh tab Admin tidak terpotong di ponsel | Ponsel 375 px | Tidak ada elemen melebihi lebar layar di ketujuh tab; tabel menjadi kartu berlabel | Lulus |
| UI-06 | Tab Admin yang aktif selalu terlihat di bilah tab | Ponsel 375 px | Tab aktif otomatis digeser ke tengah | Lulus |
| UI-07 | Log aktivitas Admin mudah dibaca | Desktop dan ponsel | Linimasa berbahasa Indonesia, mis. “Setoran ditakar · Sedikit endapan” | Lulus |
| UI-08 | Tampilan Admin desktop tidak berubah akibat perbaikan ponsel | Desktop 1280 px | Tabel tetap tabel; kartu Pengguna dan Log berdampingan | Lulus |
| UI-09 | Formulir setor menampilkan tarif terkunci dan estimasi | Desktop | Ringkasan menampilkan tarif per liter, estimasi saldo dan poin | Lulus |
| UI-10 | JelaBot menjawab tombol pertanyaan cepat | Desktop | Jawaban tarif resmi muncul dari data basis data | Lulus |
| UI-11 | Teks minimum penarikan di halaman Dompet sesuai Pengaturan Admin | Desktop | Teks mengikuti minimum dari server (Rp30.000 saat uji); setelah perbaikan teks, validasi, dan nilai awal formulir ikut berubah | Lulus |

## Temuan yang sudah diperbaiki

| ID | Skenario | Tingkat | Perbaikan | Status |
|---|---|---|---|---|
| T-01 | BB-15 | Sedang | Akun selain penyetor yang menyetujui takaran kini dibalas 403 dengan pesan jelas, bukan galat 500 | Diperbaiki dan diuji ulang (tes no. 40) |
| T-02 | UI-11 | Rendah | Halaman Dompet memakai minimum penarikan dari Pengaturan Admin, bukan angka tetap Rp1.000 | Diperbaiki dan diuji ulang (tes no. 41) |

