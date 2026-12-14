-- JelantahKu | Batch yang diterima fasilitas dicatat masuk ke tanki tertentu (setelah JelantahKu_Facility.sql)
-- Hanya menambah kolom baru yang boleh kosong; data lama tidak berubah.
BEGIN;
SET LOCAL search_path TO jelantahku, public;

ALTER TABLE facility_receipt
  ADD COLUMN IF NOT EXISTS tank_id uuid REFERENCES facility_tank(id) ON DELETE SET NULL;

COMMIT;
