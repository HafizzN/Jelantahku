# Kamus data JelantahKu

Daftar kolom setiap tabel, dibuat otomatis dari file migrasi di [`backend/sql/`](../backend/sql). PK = kunci utama, FK = kunci tamu, UK = unik. Tipe `liters` = numeric(14,3) ≥ 0, `rupiah` dan `points` = bigint ≥ 0.

## A. Akun, organisasi, dan peran

### `account`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `auth_subject` | text | UK | tidak | - |
| `display_name` | text | - | tidak | - |
| `disabled` | boolean | - | tidak | - |
| `created_at` | timestamptz | - | tidak | - |

### `credential`

Didefinisikan di `JelantahKu_Auth.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `account_id` | uuid | PK, FK | tidak | `account` |
| `email` | text | UK | tidak | - |
| `password_hash` | text | - | tidak | - |
| `updated_at` | timestamptz | - | tidak | - |

### `app_session`

Didefinisikan di `JelantahKu_Auth.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `token_hash` | text | PK | tidak | - |
| `account_id` | uuid | FK | tidak | `account` |
| `expires_at` | timestamptz | - | tidak | - |
| `created_at` | timestamptz | - | tidak | - |

### `organization`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `name` | text | - | tidak | - |
| `kind` | text | - | tidak | - |
| `verified_at` | timestamptz | - | ya | - |
| `active` | boolean | - | tidak | - |

### `membership`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `org_id` | uuid | PK, FK | tidak | `organization` |
| `user_id` | uuid | PK, FK | tidak | `account` |
| `role` | text | PK | tidak | - |

### `donor`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `person_id` | uuid | FK, UK | ya | `account` |
| `culinary_org_id` | uuid | FK, UK | ya | `organization` |

## B. Setoran, takaran, dan buku besar saldo

### `zone`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `name` | text | UK | tidak | - |
| `active` | boolean | - | tidak | - |
| `address` | text | - | ya | - (ditambah di `JelantahKu_Settings.sql`) |

### `collection_slot`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `zone_id` | uuid | FK | tidak | `zone` |
| `starts_at` | timestamptz | - | tidak | - |
| `ends_at` | timestamptz | - | tidak | - |
| `capacity` | integer | - | tidak | - |

Unik gabungan: (zone_id,starts_at).

### `rate_plan`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `zone_id` | uuid | FK | tidak | `zone` |
| `starts_at` | timestamptz | - | tidak | - |
| `cash_per_l` | bigint | - | tidak | - |
| `points_per_l` | bigint | - | tidak | - |
| `min_l` | numeric | - | tidak | - |

Unik gabungan: (zone_id,starts_at).

### `deposit`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `donor_id` | uuid | FK | tidak | `donor` |
| `slot_id` | uuid | FK | tidak | `collection_slot` |
| `rate_id` | uuid | FK | tidak | `rate_plan` |
| `collector_id` | uuid | FK | ya | `account` |
| `created_by` | uuid | FK | tidak | `account` |
| `request_key` | uuid | - | tidak | - |
| `address_private` | text | - | tidak | - |
| `estimated_l` | numeric | - | tidak | - |
| `cash_per_l` | bigint | - | tidak | - |
| `points_per_l` | bigint | - | tidak | - |
| `status` | text | - | tidak | - |
| `created_at` | timestamptz | - | tidak | - |

Unik gabungan: (donor_id,request_key); (id,donor_id).

### `inspection`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `deposit_id` | uuid | PK, FK | tidak | `deposit` |
| `offered_l` | numeric | - | tidak | - |
| `accepted_l` | numeric | - | tidak | - |
| `rejected_l` | numeric | - | tidak | - |
| `method` | text | - | tidak | - |
| `reason` | text | - | ya | - |
| `measured_by` | uuid | FK | tidak | `account` |
| `measured_at` | timestamptz | - | tidak | - |
| `approved_by` | uuid | FK | ya | `account` |
| `approved_at` | timestamptz | - | ya | - |

### `wallet_entry`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `donor_id` | uuid | FK | tidak | `voucher` |
| `deposit_id` | uuid | FK | ya | `deposit` |
| `payout_id` | uuid | FK | ya | `payout` |
| `voucher_id` | uuid | FK | ya | `voucher` |
| `kind` | text | - | tidak | - |
| `cash_delta` | bigint | - | tidak | - |
| `held_delta` | bigint | - | tidak | - |
| `points_delta` | bigint | - | tidak | - |
| `created_at` | timestamptz | - | tidak | - |

Unik gabungan: (deposit_id,kind); (payout_id,kind); (voucher_id,kind).

### `payout`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `donor_id` | uuid | FK | tidak | `donor` |
| `amount` | bigint | - | tidak | - |
| `destination_token` | text | - | tidak | - |
| `status` | text | - | tidak | - |
| `request_key` | uuid | - | tidak | - |
| `external_ref` | text | UK | ya | - |
| `created_at` | timestamptz | - | tidak | - |

Unik gabungan: (donor_id,request_key); (id,donor_id).

### `app_setting`

Didefinisikan di `JelantahKu_Settings.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `key` | text | PK | tidak | - |
| `value` | numeric | - | tidak | - |
| `effective_from` | timestamptz | PK | tidak | - |
| `set_by` | uuid | FK | ya | `account` |

## C. Voucher dan mitra

### `offer`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `merchant_id` | uuid | FK | tidak | `organization` |
| `title` | text | - | tidak | - |
| `terms` | text | - | tidak | - |
| `reimbursement` | bigint | - | tidak | - |
| `price_points` | bigint | - | tidak | - |
| `remaining` | integer | - | tidak | - |
| `active` | boolean | - | tidak | - |
| `starts_at` | timestamptz | - | tidak | - |
| `ends_at` | timestamptz | - | tidak | - |

### `voucher`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `donor_id` | uuid | FK | tidak | `donor` |
| `offer_id` | uuid | FK | tidak | `offer` |
| `token_key_version` | integer | - | tidak | - |
| `token_hash` | text | UK | tidak | - |
| `points_cost` | bigint | - | tidak | - |
| `reimbursement` | bigint | - | tidak | - |
| `request_key` | uuid | - | tidak | - |
| `expires_at` | timestamptz | - | tidak | - |
| `status` | text | - | tidak | - |
| `used_at` | timestamptz | - | ya | - |
| `used_by` | uuid | FK | ya | `account` |
| `created_at` | timestamptz | - | tidak | - |

Unik gabungan: (donor_id,request_key); (id,donor_id).

### `merchant_settlement`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `merchant_id` | uuid | FK | tidak | `organization` |
| `period_start` | date | - | tidak | - |
| `period_end` | date | - | tidak | - |
| `status` | text | - | tidak | - |
| `payment_ref` | text | UK | ya | - |

### `settlement_item`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `voucher_id` | uuid | PK, FK | tidak | `voucher` |
| `settlement_id` | uuid | FK | tidak | `merchant_settlement` |
| `amount` | bigint | - | tidak | - |

## D. Distribusi ke fasilitas biofuel dan dampak

### `shipment`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `batch_code` | text | UK | tidak | - |
| `processor_id` | uuid | FK | tidak | `organization` |
| `pathway` | text | - | tidak | - |
| `status` | text | - | tidak | - |
| `dispatched_at` | timestamptz | - | ya | - |

### `shipment_item`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `shipment_id` | uuid | PK, FK | tidak | `shipment` |
| `deposit_id` | uuid | PK, FK | tidak | `deposit` |
| `allocated_l` | numeric | - | tidak | - |

### `facility_receipt`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `shipment_id` | uuid | PK, FK | tidak | `shipment` |
| `accepted_l` | numeric | - | tidak | - |
| `rejected_l` | numeric | - | tidak | - |
| `difference_note` | text | - | ya | - |
| `received_by` | uuid | FK | tidak | `account` |
| `received_at` | timestamptz | - | tidak | - |
| `evidence_key` | text | - | tidak | - |
| `tank_id` | uuid | FK | ya | `facility_tank` (ditambah di `JelantahKu_TankReceipt.sql`) |

### `facility_tank`

Didefinisikan di `JelantahKu_Facility.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `processor_id` | uuid | FK | tidak | `organization` |
| `name` | text | - | tidak | - |
| `address` | text | - | ya | - |
| `capacity_l` | numeric | - | tidak | - |
| `stored_l` | numeric | - | tidak | - |
| `active` | boolean | - | tidak | - |
| `created_by` | uuid | FK | ya | `account` |
| `created_at` | timestamptz | - | tidak | - |
| `updated_at` | timestamptz | - | tidak | - |

### `impact_method`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `metric` | text | - | tidak | - |
| `pathway` | text | - | tidak | - |
| `version` | text | - | tidak | - |
| `factor` | numeric(16,6) | - | tidak | - |
| `unit` | text | - | tidak | - |
| `scope_note` | text | - | tidak | - |
| `source` | text | - | tidak | - |
| `valid_from` | date | - | tidak | - |
| `valid_to` | date | - | ya | - |
| `approved_by` | uuid | FK | tidak | `account` |

Unik gabungan: (metric,pathway,version).

### `impact_record`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `deposit_id` | uuid | FK | tidak | `shipment_item` |
| `shipment_id` | uuid | FK | ya | `shipment_item` |
| `method_id` | uuid | FK | tidak | `impact_method` |
| `base_l` | numeric(18,8) | - | tidak | - |
| `result` | numeric(22,8) | - | tidak | - |
| `computed_at` | timestamptz | - | tidak | - |
| `superseded_at` | timestamptz | - | ya | - |

### `badge_rule`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `version` | text | UK | tidak | - |
| `window_days` | int | - | tidak | - |
| `min_visits` | int | - | tidak | - |
| `min_l` | numeric | - | tidak | - |
| `starts_at` | date | - | tidak | - |

### `badge_award`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `donor_id` | uuid | FK | tidak | `donor` |
| `rule_id` | uuid | FK | tidak | `badge_rule` |
| `window_start` | date | - | tidak | - |
| `window_end` | date | - | tidak | - |
| `observed_l` | numeric | - | tidak | - |
| `visits` | integer | - | tidak | - |
| `public_code` | uuid | UK | tidak | - |
| `valid_until` | timestamptz | - | tidak | - |
| `revoked_at` | timestamptz | - | ya | - |
| `reason` | text | - | ya | - |

Unik gabungan: (donor_id,rule_id,window_end).

### `audit_event`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | bigint | PK | tidak | - |
| `actor_id` | uuid | FK | ya | `account` |
| `entity_type` | text | - | tidak | - |
| `entity_id` | uuid | - | tidak | - |
| `action` | text | - | tidak | - |
| `reason` | text | - | ya | - |
| `request_key` | uuid | - | ya | - |
| `created_at` | timestamptz | - | tidak | - |

### `outbox`

Didefinisikan di `JelantahKu_PostgreSQL.sql`.

| Kolom | Tipe | Kunci | Boleh kosong | Rujukan |
|---|---|---|---|---|
| `id` | uuid | PK | tidak | - |
| `event_type` | text | - | tidak | - |
| `entity_id` | uuid | - | tidak | - |
| `event_key` | text | UK | tidak | - |
| `payload` | jsonb | - | tidak | - |
| `created_at` | timestamptz | - | tidak | - |
| `done_at` | timestamptz | - | ya | - |
| `attempts` | integer | - | tidak | - |

### View `wallet_balance`

Didefinisikan di `JelantahKu_PostgreSQL.sql`; menghitung saldo dari `wallet_entry`.

