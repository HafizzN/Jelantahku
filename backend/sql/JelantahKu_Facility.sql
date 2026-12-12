-- JelantahKu | Tanki penampungan fasilitas biofuel (setelah JelantahKu_Settings.sql)
-- Fasilitas mencatat tanki/tempat penampungan miliknya; hanya menambah tabel baru.
BEGIN;
SET LOCAL search_path TO jelantahku, public;

CREATE TABLE IF NOT EXISTS facility_tank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  processor_id uuid NOT NULL REFERENCES organization,
  name text NOT NULL CHECK (length(trim(name)) >= 2),
  address text,
  capacity_l numeric NOT NULL CHECK (capacity_l > 0),
  stored_l numeric NOT NULL DEFAULT 0 CHECK (stored_l >= 0),
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES account,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (stored_l <= capacity_l)
);
CREATE INDEX IF NOT EXISTS facility_tank_processor_idx ON facility_tank (processor_id);

COMMIT;
