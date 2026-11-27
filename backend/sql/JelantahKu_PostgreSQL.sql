-- JelantahKu | Migrasi awal, PostgreSQL 16+ | jalankan sekali pada basis data kosong.
-- Aplikasi wajib membatasi akses per objek dan menjalankan perintah domain
-- secara transaksional sesuai PRD. Penggunaan langsung oleh browser dilarang.
BEGIN;
CREATE SCHEMA jelantahku;
SET LOCAL search_path TO jelantahku, public;
CREATE DOMAIN liters AS numeric(14,3) CHECK (VALUE >= 0);
CREATE DOMAIN rupiah AS bigint CHECK (VALUE >= 0);
CREATE DOMAIN points AS bigint CHECK (VALUE >= 0);
CREATE TABLE account (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), auth_subject text NOT NULL UNIQUE,
 display_name text NOT NULL, disabled boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE organization (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('culinary','merchant','processor','operator')),
 verified_at timestamptz, active boolean NOT NULL DEFAULT true
);
CREATE TABLE membership (
 org_id uuid REFERENCES organization, user_id uuid REFERENCES account,
 role text CHECK(role IN ('owner','staff','collector','ops','finance','reviewer')),
 PRIMARY KEY(org_id,user_id,role)
);
CREATE TABLE donor (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), person_id uuid UNIQUE REFERENCES account,
 culinary_org_id uuid UNIQUE REFERENCES organization,
 CHECK(num_nonnulls(person_id,culinary_org_id)=1)
);
CREATE TABLE zone (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text UNIQUE NOT NULL, active boolean NOT NULL DEFAULT true
);
CREATE TABLE collection_slot (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), zone_id uuid NOT NULL REFERENCES zone,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, capacity integer NOT NULL CHECK(capacity>0),
 CHECK(ends_at>starts_at), UNIQUE(zone_id,starts_at)
);
CREATE TABLE rate_plan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), zone_id uuid NOT NULL REFERENCES zone,
 starts_at timestamptz NOT NULL, cash_per_l rupiah NOT NULL, points_per_l points NOT NULL,
 min_l liters NOT NULL, UNIQUE(zone_id,starts_at), CHECK(cash_per_l>0 AND points_per_l>0)
);
CREATE TABLE deposit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), donor_id uuid NOT NULL REFERENCES donor,
 slot_id uuid NOT NULL REFERENCES collection_slot, rate_id uuid NOT NULL REFERENCES rate_plan,
 collector_id uuid REFERENCES account, created_by uuid NOT NULL REFERENCES account,
 request_key uuid NOT NULL, address_private text NOT NULL, estimated_l liters NOT NULL CHECK(estimated_l>0),
 cash_per_l rupiah NOT NULL CHECK(cash_per_l>0), points_per_l points NOT NULL CHECK(points_per_l>0),
 status text NOT NULL CHECK(status IN ('requested','assigned','en_route','awaiting_approval','credited','cancelled','failed','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(donor_id,request_key), UNIQUE(id,donor_id)
);
CREATE INDEX deposit_slot_status ON deposit(slot_id,status);
CREATE INDEX deposit_donor_time ON deposit(donor_id,created_at DESC);
CREATE INDEX deposit_collector_status ON deposit(collector_id,status);
CREATE TABLE inspection (
 deposit_id uuid PRIMARY KEY REFERENCES deposit, offered_l liters NOT NULL CHECK(offered_l>0),
 accepted_l liters NOT NULL, rejected_l liters NOT NULL, method text NOT NULL, reason text,
 measured_by uuid NOT NULL REFERENCES account, measured_at timestamptz NOT NULL DEFAULT now(),
 approved_by uuid REFERENCES account, approved_at timestamptz,
 CHECK(offered_l=accepted_l+rejected_l), CHECK(rejected_l=0 OR nullif(btrim(reason),'') IS NOT NULL),
 CHECK((approved_by IS NULL)=(approved_at IS NULL))
);
CREATE TABLE payout (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), donor_id uuid NOT NULL REFERENCES donor,
 amount rupiah NOT NULL CHECK(amount>0), destination_token text NOT NULL,
 status text NOT NULL CHECK(status IN ('held','processing','paid','failed','review')),
 request_key uuid NOT NULL, external_ref text UNIQUE, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(donor_id,request_key), UNIQUE(id,donor_id)
);
CREATE TABLE offer (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), merchant_id uuid NOT NULL REFERENCES organization,
 title text NOT NULL, terms text NOT NULL, reimbursement rupiah NOT NULL, price_points points NOT NULL CHECK(price_points>0),
 remaining integer NOT NULL CHECK(remaining>=0), active boolean NOT NULL DEFAULT true,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, CHECK(ends_at>starts_at)
);
CREATE TABLE voucher (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), donor_id uuid NOT NULL REFERENCES donor,
 offer_id uuid NOT NULL REFERENCES offer, token_key_version integer NOT NULL CHECK(token_key_version>0), token_hash text NOT NULL UNIQUE, points_cost points NOT NULL CHECK(points_cost>0),
 reimbursement rupiah NOT NULL, request_key uuid NOT NULL, expires_at timestamptz NOT NULL,
 status text NOT NULL CHECK(status IN ('issued','used','expired','void')), used_at timestamptz,
 used_by uuid REFERENCES account, created_at timestamptz NOT NULL DEFAULT now(), CHECK(expires_at>created_at),
 CHECK((used_at IS NOT NULL)=(status='used') AND (used_by IS NOT NULL)=(status='used')),
 UNIQUE(donor_id,request_key), UNIQUE(id,donor_id)
);
CREATE INDEX voucher_expiry ON voucher(expires_at) WHERE status='issued';
CREATE TABLE wallet_entry (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), donor_id uuid NOT NULL REFERENCES donor,
 deposit_id uuid, payout_id uuid, voucher_id uuid,
 kind text NOT NULL CHECK(kind IN ('earn','hold','pay','release','redeem','refund')),
 cash_delta bigint NOT NULL DEFAULT 0, held_delta bigint NOT NULL DEFAULT 0, points_delta bigint NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), CHECK(num_nonnulls(deposit_id,payout_id,voucher_id)=1),
 FOREIGN KEY(deposit_id,donor_id) REFERENCES deposit(id,donor_id),
 FOREIGN KEY(payout_id,donor_id) REFERENCES payout(id,donor_id),
 FOREIGN KEY(voucher_id,donor_id) REFERENCES voucher(id,donor_id),
 CHECK((kind='earn' AND deposit_id IS NOT NULL AND cash_delta>=0 AND held_delta=0 AND points_delta>=0)
 OR (kind='hold' AND payout_id IS NOT NULL AND cash_delta<0 AND held_delta=-cash_delta AND points_delta=0)
 OR (kind='pay' AND payout_id IS NOT NULL AND held_delta<0 AND cash_delta=0 AND points_delta=0)
 OR (kind='release' AND payout_id IS NOT NULL AND held_delta<0 AND cash_delta=-held_delta AND points_delta=0)
 OR (kind IN ('redeem','refund') AND voucher_id IS NOT NULL AND cash_delta=0 AND held_delta=0 AND
 ((kind='redeem' AND points_delta<0) OR (kind='refund' AND points_delta>0)))),
 UNIQUE(deposit_id,kind), UNIQUE(payout_id,kind), UNIQUE(voucher_id,kind)
);
CREATE UNIQUE INDEX one_payout_result ON wallet_entry(payout_id) WHERE kind IN ('pay','release');
CREATE INDEX wallet_history ON wallet_entry(donor_id,created_at DESC);
CREATE VIEW wallet_balance AS
 SELECT d.id AS donor_id,coalesce(sum(e.cash_delta),0) AS available_idr,
 coalesce(sum(e.held_delta),0) AS held_idr,coalesce(sum(e.points_delta),0) AS available_points
 FROM donor d LEFT JOIN wallet_entry e ON e.donor_id=d.id GROUP BY d.id;
CREATE TABLE merchant_settlement (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), merchant_id uuid NOT NULL REFERENCES organization,
 period_start date NOT NULL, period_end date NOT NULL, status text NOT NULL CHECK(status IN ('open','paid')),
 payment_ref text UNIQUE, CHECK(period_end>=period_start), CHECK((status='paid')=(payment_ref IS NOT NULL))
);
CREATE TABLE settlement_item (
 voucher_id uuid PRIMARY KEY REFERENCES voucher, settlement_id uuid NOT NULL REFERENCES merchant_settlement,
 amount rupiah NOT NULL
);
CREATE TABLE shipment (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), batch_code text NOT NULL UNIQUE,
 processor_id uuid NOT NULL REFERENCES organization, pathway text NOT NULL CHECK(pathway IN ('biodiesel','bioavtur','undetermined')),
 status text NOT NULL CHECK(status IN ('draft','sent','received')), dispatched_at timestamptz
);
CREATE TABLE shipment_item (
 shipment_id uuid REFERENCES shipment, deposit_id uuid REFERENCES deposit, allocated_l liters NOT NULL CHECK(allocated_l>0),
 PRIMARY KEY(shipment_id,deposit_id)
);
CREATE INDEX shipment_item_deposit ON shipment_item(deposit_id);
CREATE TABLE facility_receipt (
 shipment_id uuid PRIMARY KEY REFERENCES shipment, accepted_l liters NOT NULL, rejected_l liters NOT NULL,
 difference_note text, received_by uuid NOT NULL REFERENCES account, received_at timestamptz NOT NULL,
 evidence_key text NOT NULL
);
CREATE TABLE impact_method (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), metric text NOT NULL CHECK(metric IN ('water','carbon')),
 pathway text NOT NULL CHECK(pathway IN ('all','biodiesel','bioavtur')), version text NOT NULL,
 factor numeric(16,6) NOT NULL, unit text NOT NULL, scope_note text NOT NULL,
 source text NOT NULL, valid_from date NOT NULL, valid_to date, approved_by uuid NOT NULL REFERENCES account,
 CHECK(valid_to IS NULL OR valid_to>=valid_from),
 CHECK((metric='water' AND pathway='all' AND unit='L_water/L_UCO' AND factor>=0) OR
 (metric='carbon' AND pathway<>'all' AND unit='kgCO2e/L_UCO')), UNIQUE(metric,pathway,version)
);
CREATE TABLE impact_record (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), deposit_id uuid NOT NULL REFERENCES deposit,
 shipment_id uuid, method_id uuid NOT NULL REFERENCES impact_method,
 base_l numeric(18,8) NOT NULL CHECK(base_l>=0), result numeric(22,8) NOT NULL,
 computed_at timestamptz NOT NULL DEFAULT now(), superseded_at timestamptz,
 FOREIGN KEY(shipment_id,deposit_id) REFERENCES shipment_item(shipment_id,deposit_id)
);
CREATE UNIQUE INDEX current_water ON impact_record(deposit_id) WHERE shipment_id IS NULL AND superseded_at IS NULL;
CREATE UNIQUE INDEX current_carbon ON impact_record(shipment_id,deposit_id) WHERE shipment_id IS NOT NULL AND superseded_at IS NULL;
CREATE TABLE badge_rule (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), version text NOT NULL UNIQUE, window_days int NOT NULL CHECK(window_days>0),
 min_visits int NOT NULL CHECK(min_visits>0), min_l liters NOT NULL CHECK(min_l>0), starts_at date NOT NULL
);
CREATE TABLE badge_award (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), donor_id uuid NOT NULL REFERENCES donor, rule_id uuid NOT NULL REFERENCES badge_rule,
 window_start date NOT NULL, window_end date NOT NULL, observed_l liters NOT NULL, visits integer NOT NULL CHECK(visits>=0),
 public_code uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(), valid_until timestamptz NOT NULL, revoked_at timestamptz,
 reason text, CHECK(window_end>=window_start), UNIQUE(donor_id,rule_id,window_end)
);
CREATE TABLE audit_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid REFERENCES account,
 entity_type text NOT NULL, entity_id uuid NOT NULL, action text NOT NULL, reason text, request_key uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_subject ON audit_event(entity_type,entity_id,created_at);
CREATE TABLE outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_type text NOT NULL, entity_id uuid NOT NULL,
 event_key text NOT NULL UNIQUE, payload jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(),
 done_at timestamptz, attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0)
);
CREATE INDEX pending_outbox ON outbox(created_at) WHERE done_at IS NULL;

-- Hanya baris baru pada jurnal dan audit. Batasi TRUNCATE & kepemilikan skema melalui role deployment.
CREATE FUNCTION block_rewrite() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'append-only table'; END; $$;
CREATE TRIGGER wallet_append_only BEFORE UPDATE OR DELETE ON wallet_entry FOR EACH ROW EXECUTE FUNCTION block_rewrite();
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON audit_event FOR EACH ROW EXECUTE FUNCTION block_rewrite();

-- Dipanggil service setelah autentikasi; p_actor wajib berasal dari sesi.
CREATE FUNCTION credit_deposit(p_deposit uuid, p_actor uuid) RETURNS uuid
LANGUAGE plpgsql SET search_path=jelantahku,pg_catalog AS $$
DECLARE d deposit%ROWTYPE; m inspection%ROWTYPE; entry_id uuid;
BEGIN
 SELECT * INTO STRICT d FROM deposit WHERE id=p_deposit FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM donor s JOIN account a ON a.id=p_actor AND NOT a.disabled
   WHERE s.id=d.donor_id AND (s.person_id=p_actor OR EXISTS(SELECT 1 FROM membership mem
   JOIN organization o ON o.id=mem.org_id WHERE mem.org_id=s.culinary_org_id AND mem.user_id=p_actor
   AND o.active AND o.kind='culinary' AND mem.role IN ('staff','owner')))) THEN
   RAISE EXCEPTION 'actor cannot approve this deposit'; END IF;
 IF d.status='credited' THEN
   SELECT id INTO STRICT entry_id FROM wallet_entry WHERE deposit_id=d.id AND kind='earn'; RETURN entry_id;
 END IF;
 IF d.status <> 'awaiting_approval' THEN RAISE EXCEPTION 'invalid deposit state'; END IF;
 SELECT * INTO STRICT m FROM inspection WHERE deposit_id=d.id FOR UPDATE;
 IF m.accepted_l<=0 THEN RAISE EXCEPTION 'accepted volume must be positive'; END IF;
 PERFORM 1 FROM donor WHERE id=d.donor_id FOR UPDATE;
 INSERT INTO wallet_entry(donor_id,deposit_id,kind,cash_delta,points_delta)
 VALUES(d.donor_id,d.id,'earn',round(m.accepted_l*d.cash_per_l)::bigint,
 floor(m.accepted_l*d.points_per_l)::bigint) RETURNING id INTO entry_id;
 UPDATE inspection SET approved_by=p_actor,approved_at=now() WHERE deposit_id=d.id;
 UPDATE deposit SET status='credited' WHERE id=d.id;
 INSERT INTO audit_event(actor_id,entity_type,entity_id,action) VALUES(p_actor,'deposit',d.id,'credited');
 INSERT INTO outbox(event_type,entity_id,event_key) VALUES('deposit.credited',d.id,'earn:'||d.id::text);
 RETURN entry_id;
END; $$;
COMMIT;
