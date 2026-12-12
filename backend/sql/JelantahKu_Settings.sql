-- JelantahKu | Migrasi pengaturan bisnis (setelah JelantahKu_Auth.sql)
-- Pengaturan berversi: setiap perubahan adalah baris baru dengan effective_from,
-- sehingga transaksi lama tidak terpengaruh. Hanya menambah, tidak menghapus apa pun.
BEGIN;
SET LOCAL search_path TO jelantahku, public;

CREATE TABLE IF NOT EXISTS app_setting (
  key text NOT NULL CHECK (key IN ('min_payout_idr', 'factory_price_per_l')),
  value numeric NOT NULL CHECK (value >= 0),
  effective_from timestamptz NOT NULL DEFAULT now(),
  set_by uuid REFERENCES account,
  PRIMARY KEY (key, effective_from)
);

INSERT INTO app_setting (key, value, effective_from) VALUES
  ('min_payout_idr', 20000, '2026-01-01T00:00:00+07'),
  ('factory_price_per_l', 10000, '2026-01-01T00:00:00+07')
ON CONFLICT DO NOTHING;

ALTER TABLE zone ADD COLUMN IF NOT EXISTS address text;

COMMIT;
