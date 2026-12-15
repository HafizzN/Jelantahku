# ERD JelantahKu

Dibuat otomatis dari file migrasi di [`backend/sql/`](../backend/sql) dengan urutan:

1. `JelantahKu_PostgreSQL.sql`
2. `JelantahKu_Auth.sql`
3. `JelantahKu_Settings.sql`
4. `JelantahKu_Facility.sql`
5. `JelantahKu_TankReceipt.sql`

Total **28 tabel** dan **1 view** (`wallet_balance`). Semua tabel ada di skema `jelantahku`. Diagram di bawah dirender langsung oleh GitHub (Mermaid).

Notasi: `||--o{` = relasi wajib satu-ke-banyak, `|o--o{` = relasi opsional (kolom FK boleh kosong).

## Peta relasi seluruh tabel

```mermaid
erDiagram
  account {
    uuid id PK
  }
  organization {
    uuid id PK
  }
  membership {
    uuid org_id PK
  }
  donor {
    uuid id PK
  }
  zone {
    uuid id PK
  }
  collection_slot {
    uuid id PK
  }
  rate_plan {
    uuid id PK
  }
  deposit {
    uuid id PK
  }
  inspection {
    uuid deposit_id PK
  }
  payout {
    uuid id PK
  }
  offer {
    uuid id PK
  }
  voucher {
    uuid id PK
  }
  wallet_entry {
    uuid id PK
  }
  merchant_settlement {
    uuid id PK
  }
  settlement_item {
    uuid voucher_id PK
  }
  shipment {
    uuid id PK
  }
  shipment_item {
    uuid shipment_id PK
  }
  facility_receipt {
    uuid shipment_id PK
  }
  impact_method {
    uuid id PK
  }
  impact_record {
    uuid id PK
  }
  badge_rule {
    uuid id PK
  }
  badge_award {
    uuid id PK
  }
  audit_event {
    bigint id PK
  }
  outbox {
    uuid id PK
  }
  credential {
    uuid account_id PK
  }
  app_session {
    text token_hash PK
  }
  app_setting {
    text key PK
  }
  facility_tank {
    uuid id PK
  }
  organization ||--o{ membership : "org_id"
  account ||--o{ membership : "user_id"
  account |o--o{ donor : "person_id"
  organization |o--o{ donor : "culinary_org_id"
  zone ||--o{ collection_slot : "zone_id"
  zone ||--o{ rate_plan : "zone_id"
  donor ||--o{ deposit : "donor_id"
  collection_slot ||--o{ deposit : "slot_id"
  rate_plan ||--o{ deposit : "rate_id"
  account |o--o{ deposit : "collector_id"
  account ||--o{ deposit : "created_by"
  deposit ||--o{ inspection : "deposit_id"
  account ||--o{ inspection : "measured_by"
  account |o--o{ inspection : "approved_by"
  donor ||--o{ payout : "donor_id"
  organization ||--o{ offer : "merchant_id"
  donor ||--o{ voucher : "donor_id"
  offer ||--o{ voucher : "offer_id"
  account |o--o{ voucher : "used_by"
  voucher ||--o{ wallet_entry : "donor_id"
  deposit |o--o{ wallet_entry : "deposit_id"
  payout |o--o{ wallet_entry : "payout_id"
  voucher |o--o{ wallet_entry : "voucher_id"
  organization ||--o{ merchant_settlement : "merchant_id"
  voucher ||--o{ settlement_item : "voucher_id"
  merchant_settlement ||--o{ settlement_item : "settlement_id"
  organization ||--o{ shipment : "processor_id"
  shipment ||--o{ shipment_item : "shipment_id"
  deposit ||--o{ shipment_item : "deposit_id"
  shipment ||--o{ facility_receipt : "shipment_id"
  account ||--o{ facility_receipt : "received_by"
  facility_tank |o--o{ facility_receipt : "tank_id"
  account ||--o{ impact_method : "approved_by"
  shipment_item ||--o{ impact_record : "deposit_id"
  shipment_item |o--o{ impact_record : "shipment_id"
  impact_method ||--o{ impact_record : "method_id"
  donor ||--o{ badge_award : "donor_id"
  badge_rule ||--o{ badge_award : "rule_id"
  account |o--o{ audit_event : "actor_id"
  account ||--o{ credential : "account_id"
  account ||--o{ app_session : "account_id"
  account |o--o{ app_setting : "set_by"
  organization ||--o{ facility_tank : "processor_id"
  account |o--o{ facility_tank : "created_by"
```

## A. Akun, organisasi, dan peran

```mermaid
erDiagram
  account {
    uuid id PK
    text auth_subject UK
    text display_name
    boolean disabled
    timestamptz created_at
  }
  credential {
    uuid account_id PK,FK
    text email UK
    text password_hash
    timestamptz updated_at
  }
  app_session {
    text token_hash PK
    uuid account_id FK
    timestamptz expires_at
    timestamptz created_at
  }
  organization {
    uuid id PK
    text name
    text kind
    timestamptz verified_at
    boolean active
  }
  membership {
    uuid org_id PK,FK
    uuid user_id PK,FK
    text role PK
  }
  donor {
    uuid id PK
    uuid person_id FK,UK
    uuid culinary_org_id FK,UK
  }
  account ||--o{ credential : "account_id"
  account ||--o{ app_session : "account_id"
  organization ||--o{ membership : "org_id"
  account ||--o{ membership : "user_id"
  account |o--o{ donor : "person_id"
  organization |o--o{ donor : "culinary_org_id"
```

## B. Setoran, takaran, dan buku besar saldo

```mermaid
erDiagram
  zone {
    uuid id PK
    text name UK
    boolean active
    text address
  }
  collection_slot {
    uuid id PK
    uuid zone_id FK
    timestamptz starts_at
    timestamptz ends_at
    integer capacity
  }
  rate_plan {
    uuid id PK
    uuid zone_id FK
    timestamptz starts_at
    bigint cash_per_l
    bigint points_per_l
    numeric min_l
  }
  deposit {
    uuid id PK
    uuid donor_id FK
    uuid slot_id FK
    uuid rate_id FK
    uuid collector_id FK
    uuid created_by FK
    uuid request_key
    text address_private
    numeric estimated_l
    bigint cash_per_l
    bigint points_per_l
    text status
    timestamptz created_at
  }
  inspection {
    uuid deposit_id PK,FK
    numeric offered_l
    numeric accepted_l
    numeric rejected_l
    text method
    text reason
    uuid measured_by FK
    timestamptz measured_at
    uuid approved_by FK
    timestamptz approved_at
  }
  wallet_entry {
    uuid id PK
    uuid donor_id FK
    uuid deposit_id FK
    uuid payout_id FK
    uuid voucher_id FK
    text kind
    bigint cash_delta
    bigint held_delta
    bigint points_delta
    timestamptz created_at
  }
  payout {
    uuid id PK
    uuid donor_id FK
    bigint amount
    text destination_token
    text status
    uuid request_key
    text external_ref UK
    timestamptz created_at
  }
  app_setting {
    text key PK
    numeric value
    timestamptz effective_from PK
    uuid set_by FK
  }
  zone ||--o{ collection_slot : "zone_id"
  zone ||--o{ rate_plan : "zone_id"
  collection_slot ||--o{ deposit : "slot_id"
  rate_plan ||--o{ deposit : "rate_id"
  deposit ||--o{ inspection : "deposit_id"
  deposit |o--o{ wallet_entry : "deposit_id"
  payout |o--o{ wallet_entry : "payout_id"
```

Relasi ke tabel di kelompok lain: `app_setting.set_by` → `account`; `deposit.collector_id` → `account`; `deposit.created_by` → `account`; `inspection.approved_by` → `account`; `inspection.measured_by` → `account`; `deposit.donor_id` → `donor`; `payout.donor_id` → `donor`; `wallet_entry.donor_id` → `voucher`; `wallet_entry.voucher_id` → `voucher`.

## C. Voucher dan mitra

```mermaid
erDiagram
  offer {
    uuid id PK
    uuid merchant_id FK
    text title
    text terms
    bigint reimbursement
    bigint price_points
    integer remaining
    boolean active
    timestamptz starts_at
    timestamptz ends_at
  }
  voucher {
    uuid id PK
    uuid donor_id FK
    uuid offer_id FK
    integer token_key_version
    text token_hash UK
    bigint points_cost
    bigint reimbursement
    uuid request_key
    timestamptz expires_at
    text status
    timestamptz used_at
    uuid used_by FK
    timestamptz created_at
  }
  merchant_settlement {
    uuid id PK
    uuid merchant_id FK
    date period_start
    date period_end
    text status
    text payment_ref UK
  }
  settlement_item {
    uuid voucher_id PK,FK
    uuid settlement_id FK
    bigint amount
  }
  offer ||--o{ voucher : "offer_id"
  voucher ||--o{ settlement_item : "voucher_id"
  merchant_settlement ||--o{ settlement_item : "settlement_id"
```

Relasi ke tabel di kelompok lain: `voucher.used_by` → `account`; `voucher.donor_id` → `donor`; `merchant_settlement.merchant_id` → `organization`; `offer.merchant_id` → `organization`.

## D. Distribusi ke fasilitas biofuel dan dampak

```mermaid
erDiagram
  shipment {
    uuid id PK
    text batch_code UK
    uuid processor_id FK
    text pathway
    text status
    timestamptz dispatched_at
  }
  shipment_item {
    uuid shipment_id PK,FK
    uuid deposit_id PK,FK
    numeric allocated_l
  }
  facility_receipt {
    uuid shipment_id PK,FK
    numeric accepted_l
    numeric rejected_l
    text difference_note
    uuid received_by FK
    timestamptz received_at
    text evidence_key
    uuid tank_id FK
  }
  facility_tank {
    uuid id PK
    uuid processor_id FK
    text name
    text address
    numeric capacity_l
    numeric stored_l
    boolean active
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }
  impact_method {
    uuid id PK
    text metric
    text pathway
    text version
    numeric_16_6 factor
    text unit
    text scope_note
    text source
    date valid_from
    date valid_to
    uuid approved_by FK
  }
  impact_record {
    uuid id PK
    uuid deposit_id FK
    uuid shipment_id FK
    uuid method_id FK
    numeric_18_8 base_l
    numeric_22_8 result
    timestamptz computed_at
    timestamptz superseded_at
  }
  badge_rule {
    uuid id PK
    text version UK
    int window_days
    int min_visits
    numeric min_l
    date starts_at
  }
  badge_award {
    uuid id PK
    uuid donor_id FK
    uuid rule_id FK
    date window_start
    date window_end
    numeric observed_l
    integer visits
    uuid public_code UK
    timestamptz valid_until
    timestamptz revoked_at
    text reason
  }
  audit_event {
    bigint id PK
    uuid actor_id FK
    text entity_type
    uuid entity_id
    text action
    text reason
    uuid request_key
    timestamptz created_at
  }
  outbox {
    uuid id PK
    text event_type
    uuid entity_id
    text event_key UK
    jsonb payload
    timestamptz created_at
    timestamptz done_at
    integer attempts
  }
  shipment ||--o{ shipment_item : "shipment_id"
  shipment ||--o{ facility_receipt : "shipment_id"
  facility_tank |o--o{ facility_receipt : "tank_id"
  shipment_item ||--o{ impact_record : "deposit_id"
  shipment_item |o--o{ impact_record : "shipment_id"
  impact_method ||--o{ impact_record : "method_id"
  badge_rule ||--o{ badge_award : "rule_id"
```

Relasi ke tabel di kelompok lain: `audit_event.actor_id` → `account`; `facility_receipt.received_by` → `account`; `facility_tank.created_by` → `account`; `impact_method.approved_by` → `account`; `shipment_item.deposit_id` → `deposit`; `badge_award.donor_id` → `donor`; `facility_tank.processor_id` → `organization`; `shipment.processor_id` → `organization`.

Gambar ERD statis (PNG) yang dipakai di laporan ada di folder [`gambar/`](gambar).
