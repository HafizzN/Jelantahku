# Basis data JelantahKu

JelantahKu memakai PostgreSQL: Neon di produksi, PGlite (PostgreSQL di dalam proses) saat pengembangan lokal dan tes. Semua tabel ada di skema `jelantahku`.

| Berkas | Isi |
|---|---|
| [`ERD.md`](ERD.md) | Diagram relasi entitas (Mermaid, dirender langsung oleh GitHub): peta seluruh tabel, lalu empat kelompok rinci |
| [`KAMUS_DATA.md`](KAMUS_DATA.md) | Kolom, tipe, kunci, dan rujukan setiap tabel |
| [`gambar/`](gambar) | ERD statis (PNG) untuk laporan |
| [`../backend/sql/`](../backend/sql) | Skrip migrasi SQL yang benar-benar dijalankan aplikasi |

## Urutan migrasi

Backend menjalankan migrasi otomatis saat start (`backend/src/lib/db.ts`). Setiap berkas hanya dijalankan jika tabel atau kolom penandanya belum ada, jadi aman dijalankan ulang.

| Urutan | Berkas | Yang ditambahkan |
|---|---|---|
| 1 | `JelantahKu_PostgreSQL.sql` | Skema inti: akun, organisasi, setoran, takaran, buku besar saldo, voucher, pengiriman, dampak, lencana, audit |
| 2 | `JelantahKu_Auth.sql` | `credential` (hash kata sandi scrypt) dan `app_session` |
| 3 | `JelantahKu_Settings.sql` | `app_setting` (pengaturan berversi) dan kolom `zone.address` |
| 4 | `JelantahKu_Facility.sql` | `facility_tank` (tanki penampungan fasilitas biofuel) |
| 5 | `JelantahKu_TankReceipt.sql` | Kolom `facility_receipt.tank_id` → `facility_tank` |

## Aturan penting di tingkat basis data

- **Saldo tidak bisa diubah.** Saldo dihitung dari `wallet_entry` lewat view `wallet_balance`; koreksi dicatat sebagai baris baru, bukan mengedit baris lama.
- **Tarif dikunci per setoran.** `deposit.cash_per_l` dan `deposit.points_per_l` disalin dari `rate_plan` saat setoran dibuat, jadi perubahan tarif tidak mengubah transaksi lama.
- **Pengaturan berversi.** Setiap perubahan `app_setting` adalah baris baru dengan `effective_from`.
- **Anti klik ganda.** `deposit` unik per `(donor_id, request_key)`, sehingga permintaan yang terkirim dua kali tidak menggandakan setoran.
- **Nilai tidak boleh negatif.** Domain `liters`, `rupiah`, dan `points` menolak angka di bawah nol.

## Membuat ulang ERD dan kamus data

`ERD.md` dan `KAMUS_DATA.md` dibuat dari berkas SQL di atas. Jika skema berubah, perbarui kedua berkas ini agar tetap sesuai.
