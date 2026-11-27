import { hashPassword } from "./auth";
import { DbClient, withTransaction } from "./db";
import {
  assertCanDepositForDonor,
  assertCanManageDonorFinances,
  DomainError,
  getActorProfile,
  hasOperatorRole,
} from "./domain";

async function requireOps(client: DbClient, actorId: string) {
  const profile = await getActorProfile(actorId, client);
  if (!hasOperatorRole(profile, "ops")) {
    throw new DomainError(
      "FORBIDDEN",
      "Hanya peran operasional (ops) yang dapat mengelola data ini"
    );
  }
  return profile;
}

async function requireReviewer(client: DbClient, actorId: string) {
  const profile = await getActorProfile(actorId, client);
  if (!hasOperatorRole(profile, "reviewer")) {
    throw new DomainError(
      "FORBIDDEN",
      "Hanya penelaah (reviewer) yang dapat mengelola aturan ini"
    );
  }
  return profile;
}

function assertMerchantAccess(
  profile: Awaited<ReturnType<typeof getActorProfile>>,
  merchantId: string
) {
  const ok = profile.memberships.some(
    (m) =>
      m.org_id === merchantId &&
      m.org_kind === "merchant" &&
      m.org_active &&
      (m.role === "owner" || m.role === "staff")
  );
  if (!ok) {
    throw new DomainError("FORBIDDEN", "Bukan pengelola merchant UMKM ini");
  }
}

// ============================================================================
// 1. ZONES CRUD (ops)
// ============================================================================

export async function createZone(params: {
  actorId: string;
  name: string;
  active?: boolean;
}) {
  const name = params.name.trim();
  if (name.length < 2) {
    throw new DomainError("INVALID_NAME", "Nama wilayah minimal 2 karakter");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const dup = await client.query(`SELECT 1 FROM zone WHERE name = $1`, [name]);
    if (dup.rowCount > 0) {
      throw new DomainError("DUPLICATE_ZONE", "Nama wilayah sudah terdaftar");
    }
    const res = await client.query(
      `INSERT INTO zone (name, active) VALUES ($1, $2) RETURNING *`,
      [name, params.active ?? true]
    );
    return res.rows[0];
  });
}

export async function updateZone(params: {
  actorId: string;
  zoneId: string;
  name: string;
  active: boolean;
}) {
  const name = params.name.trim();
  if (name.length < 2) {
    throw new DomainError("INVALID_NAME", "Nama wilayah minimal 2 karakter");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const res = await client.query(
      `UPDATE zone SET name = $2, active = $3 WHERE id = $1 RETURNING *`,
      [params.zoneId, name, params.active]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Wilayah tidak ditemukan");
    }
    return res.rows[0];
  });
}

export async function deleteZone(params: { actorId: string; zoneId: string }) {
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const refCheck = await client.query(
      `SELECT (EXISTS(SELECT 1 FROM collection_slot WHERE zone_id = $1)
            OR EXISTS(SELECT 1 FROM rate_plan WHERE zone_id = $1)) AS in_use`,
      [params.zoneId]
    );
    if (refCheck.rows[0]?.in_use) {
      throw new DomainError(
        "IN_USE",
        "Wilayah masih memiliki slot jadwal atau tarif. Hapus slot/tarif terlebih dahulu atau nonaktifkan wilayah."
      );
    }
    const res = await client.query(
      `DELETE FROM zone WHERE id = $1 RETURNING id`,
      [params.zoneId]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Wilayah tidak ditemukan");
    }
    return { deleted: true, id: params.zoneId };
  });
}

// ============================================================================
// 2. RATE PLANS CRUD (ops)
// ============================================================================

export async function createRatePlan(params: {
  actorId: string;
  zoneId: string;
  startsAt?: string;
  cashPerL: number;
  pointsPerL: number;
  minL: number;
}) {
  const cashPerL = Math.round(Number(params.cashPerL));
  const pointsPerL = Math.round(Number(params.pointsPerL));
  const minL = Number(Number(params.minL).toFixed(3));
  if (cashPerL <= 0 || pointsPerL <= 0 || minL < 0 || Number.isNaN(minL)) {
    throw new DomainError(
      "INVALID_RATE",
      "Tarif rupiah/L dan poin/L harus lebih dari 0, minimum liter >= 0"
    );
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const startsAt = params.startsAt || new Date().toISOString();
    const res = await client.query(
      `INSERT INTO rate_plan (zone_id, starts_at, cash_per_l, points_per_l, min_l)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [params.zoneId, startsAt, cashPerL, pointsPerL, minL.toFixed(3)]
    );
    return res.rows[0];
  });
}

export async function updateRatePlan(params: {
  actorId: string;
  rateId: string;
  startsAt: string;
  cashPerL: number;
  pointsPerL: number;
  minL: number;
}) {
  const cashPerL = Math.round(Number(params.cashPerL));
  const pointsPerL = Math.round(Number(params.pointsPerL));
  const minL = Number(Number(params.minL).toFixed(3));
  if (cashPerL <= 0 || pointsPerL <= 0 || minL < 0 || Number.isNaN(minL)) {
    throw new DomainError("INVALID_RATE", "Nilai tarif tidak valid");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const used = await client.query(
      `SELECT 1 FROM deposit WHERE rate_id = $1 LIMIT 1`,
      [params.rateId]
    );
    if (used.rowCount > 0) {
      throw new DomainError(
        "IN_USE",
        "Tarif sudah dipakai pada transaksi setoran. Buat versi tarif baru alih-alih mengubah tarif lama."
      );
    }
    const res = await client.query(
      `UPDATE rate_plan
       SET starts_at = $2, cash_per_l = $3, points_per_l = $4, min_l = $5
       WHERE id = $1
       RETURNING *`,
      [params.rateId, params.startsAt, cashPerL, pointsPerL, minL.toFixed(3)]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Tarif tidak ditemukan");
    }
    return res.rows[0];
  });
}

export async function deleteRatePlan(params: {
  actorId: string;
  rateId: string;
}) {
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const used = await client.query(
      `SELECT 1 FROM deposit WHERE rate_id = $1 LIMIT 1`,
      [params.rateId]
    );
    if (used.rowCount > 0) {
      throw new DomainError(
        "IN_USE",
        "Tarif sudah direferensikan oleh setoran sehingga tidak dapat dihapus"
      );
    }
    const res = await client.query(
      `DELETE FROM rate_plan WHERE id = $1 RETURNING id`,
      [params.rateId]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Tarif tidak ditemukan");
    }
    return { deleted: true, id: params.rateId };
  });
}

// ============================================================================
// 3. COLLECTION SLOTS CRUD (ops)
// ============================================================================

export async function createCollectionSlot(params: {
  actorId: string;
  zoneId: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
}) {
  const capacity = Math.round(Number(params.capacity));
  if (
    !params.startsAt ||
    !params.endsAt ||
    new Date(params.endsAt) <= new Date(params.startsAt)
  ) {
    throw new DomainError(
      "INVALID_SLOT_TIME",
      "Waktu selesai slot harus lebih akhir daripada waktu mulai"
    );
  }
  if (capacity <= 0) {
    throw new DomainError("INVALID_CAPACITY", "Kapasitas slot minimal 1");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const res = await client.query(
      `INSERT INTO collection_slot (zone_id, starts_at, ends_at, capacity)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [params.zoneId, params.startsAt, params.endsAt, capacity]
    );
    return res.rows[0];
  });
}

export async function updateCollectionSlot(params: {
  actorId: string;
  slotId: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
}) {
  const capacity = Math.round(Number(params.capacity));
  if (new Date(params.endsAt) <= new Date(params.startsAt)) {
    throw new DomainError(
      "INVALID_SLOT_TIME",
      "Waktu selesai slot harus lebih akhir daripada waktu mulai"
    );
  }
  if (capacity <= 0) {
    throw new DomainError("INVALID_CAPACITY", "Kapasitas slot minimal 1");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const countRes = await client.query<{ active_cnt: number }>(
      `SELECT COUNT(*)::int AS active_cnt
       FROM deposit
       WHERE slot_id = $1 AND status NOT IN ('cancelled', 'failed', 'rejected')`,
      [params.slotId]
    );
    const activeCount = Number(countRes.rows[0].active_cnt);
    if (capacity < activeCount) {
      throw new DomainError(
        "CAPACITY_BELOW_USED",
        `Kapasitas tidak boleh kurang dari jumlah pesanan aktif (${activeCount})`
      );
    }
    const res = await client.query(
      `UPDATE collection_slot
       SET starts_at = $2, ends_at = $3, capacity = $4
       WHERE id = $1
       RETURNING *`,
      [params.slotId, params.startsAt, params.endsAt, capacity]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Slot jadwal tidak ditemukan");
    }
    return res.rows[0];
  });
}

export async function deleteCollectionSlot(params: {
  actorId: string;
  slotId: string;
}) {
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const used = await client.query(
      `SELECT 1 FROM deposit WHERE slot_id = $1 LIMIT 1`,
      [params.slotId]
    );
    if (used.rowCount > 0) {
      throw new DomainError(
        "IN_USE",
        "Slot jadwal sudah memiliki riwayat setoran sehingga tidak dapat dihapus"
      );
    }
    const res = await client.query(
      `DELETE FROM collection_slot WHERE id = $1 RETURNING id`,
      [params.slotId]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Slot jadwal tidak ditemukan");
    }
    return { deleted: true, id: params.slotId };
  });
}

// ============================================================================
// 4. ORGANIZATIONS, ACCOUNTS & MEMBERSHIPS CRUD (ops)
// ============================================================================

export async function createOrganization(params: {
  actorId: string;
  name: string;
  kind: "culinary" | "merchant" | "processor" | "operator";
  verified?: boolean;
  active?: boolean;
}) {
  const name = params.name.trim();
  if (name.length < 2) {
    throw new DomainError("INVALID_NAME", "Nama organisasi minimal 2 karakter");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const res = await client.query(
      `INSERT INTO organization (name, kind, verified_at, active)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        name,
        params.kind,
        params.verified ? new Date().toISOString() : null,
        params.active ?? true,
      ]
    );
    const org = res.rows[0];
    if (org.kind === "culinary") {
      await client.query(
        `INSERT INTO donor (person_id, culinary_org_id) VALUES (NULL, $1)`,
        [org.id]
      );
    }
    return org;
  });
}

export async function updateOrganization(params: {
  actorId: string;
  orgId: string;
  name: string;
  active: boolean;
  verified: boolean;
}) {
  const name = params.name.trim();
  if (name.length < 2) {
    throw new DomainError("INVALID_NAME", "Nama organisasi minimal 2 karakter");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const res = await client.query(
      `UPDATE organization
       SET name = $2,
           active = $3,
           verified_at = CASE WHEN $4 THEN COALESCE(verified_at, now()) ELSE NULL END
       WHERE id = $1
       RETURNING *`,
      [params.orgId, name, params.active, params.verified]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Organisasi tidak ditemukan");
    }
    return res.rows[0];
  });
}

export async function deleteOrganization(params: {
  actorId: string;
  orgId: string;
}) {
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const check = await client.query<{ blocked: boolean }>(
      `SELECT (
         EXISTS(SELECT 1 FROM membership WHERE org_id = $1) OR
         EXISTS(SELECT 1 FROM offer WHERE merchant_id = $1) OR
         EXISTS(SELECT 1 FROM shipment WHERE processor_id = $1) OR
         EXISTS(SELECT 1 FROM merchant_settlement WHERE merchant_id = $1) OR
         EXISTS(SELECT 1 FROM donor d JOIN deposit dep ON dep.donor_id = d.id WHERE d.culinary_org_id = $1)
       ) AS blocked`,
      [params.orgId]
    );
    if (check.rows[0]?.blocked) {
      throw new DomainError(
        "IN_USE",
        "Organisasi masih memiliki anggota, penawaran, batch, atau transaksi. Nonaktifkan saja alih-alih menghapus."
      );
    }
    await client.query(`DELETE FROM donor WHERE culinary_org_id = $1`, [
      params.orgId,
    ]);
    const res = await client.query(
      `DELETE FROM organization WHERE id = $1 RETURNING id`,
      [params.orgId]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Organisasi tidak ditemukan");
    }
    return { deleted: true, id: params.orgId };
  });
}

export async function createManagedAccount(params: {
  actorId: string;
  displayName: string;
  email: string;
  password: string;
  orgId?: string;
  role?: "owner" | "staff" | "collector" | "ops" | "finance" | "reviewer";
}) {
  const displayName = params.displayName.trim();
  const email = params.email.trim().toLowerCase();
  if (displayName.length < 2) {
    throw new DomainError("INVALID_NAME", "Nama tampilan minimal 2 karakter");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DomainError("INVALID_EMAIL", "Format email tidak valid");
  }
  if (!params.password || params.password.length < 8) {
    throw new DomainError("WEAK_PASSWORD", "Kata sandi minimal 8 karakter");
  }

  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const dup = await client.query(`SELECT 1 FROM credential WHERE email = $1`, [
      email,
    ]);
    if (dup.rowCount > 0) {
      throw new DomainError("EMAIL_EXISTS", "Email sudah terdaftar");
    }
    const accRes = await client.query(
      `INSERT INTO account (auth_subject, display_name)
       VALUES ($1, $2)
       RETURNING *`,
      [`local:${email}`, displayName]
    );
    const acc = accRes.rows[0];
    await client.query(
      `INSERT INTO credential (account_id, email, password_hash)
       VALUES ($1, $2, $3)`,
      [acc.id, email, hashPassword(params.password)]
    );
    await client.query(
      `INSERT INTO donor (person_id, culinary_org_id) VALUES ($1, NULL)`,
      [acc.id]
    );
    if (params.orgId && params.role) {
      await client.query(
        `INSERT INTO membership (org_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING`,
        [params.orgId, acc.id, params.role]
      );
    }
    return acc;
  });
}

export async function updateManagedAccount(params: {
  actorId: string;
  targetAccountId: string;
  displayName: string;
  disabled: boolean;
}) {
  const displayName = params.displayName.trim();
  if (displayName.length < 2) {
    throw new DomainError("INVALID_NAME", "Nama tampilan minimal 2 karakter");
  }
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    if (params.targetAccountId === params.actorId && params.disabled) {
      throw new DomainError(
        "CANNOT_DISABLE_SELF",
        "Anda tidak dapat menonaktifkan akun Anda sendiri"
      );
    }
    const res = await client.query(
      `UPDATE account SET display_name = $2, disabled = $3 WHERE id = $1 RETURNING *`,
      [params.targetAccountId, displayName, params.disabled]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Akun tidak ditemukan");
    }
    return res.rows[0];
  });
}

export async function addMembership(params: {
  actorId: string;
  orgId: string;
  userId: string;
  role: "owner" | "staff" | "collector" | "ops" | "finance" | "reviewer";
}) {
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    await client.query(
      `INSERT INTO membership (org_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [params.orgId, params.userId, params.role]
    );
    return { orgId: params.orgId, userId: params.userId, role: params.role };
  });
}

export async function removeMembership(params: {
  actorId: string;
  orgId: string;
  userId: string;
  role: "owner" | "staff" | "collector" | "ops" | "finance" | "reviewer";
}) {
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    if (params.userId === params.actorId && params.role === "ops") {
      const otherOps = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM membership m
         JOIN organization o ON o.id = m.org_id
         WHERE m.role = 'ops' AND o.kind = 'operator' AND o.active
           AND NOT (m.org_id = $1 AND m.user_id = $2)`,
        [params.orgId, params.userId]
      );
      if (Number(otherOps.rows[0].cnt) === 0) {
        throw new DomainError(
          "LAST_OPS_ROLE",
          "Tidak dapat mencabut satu-satunya hak operasional (ops) aktif"
        );
      }
    }
    await client.query(
      `DELETE FROM membership WHERE org_id = $1 AND user_id = $2 AND role = $3`,
      [params.orgId, params.userId, params.role]
    );
    return { removed: true };
  });
}

// ============================================================================
// 5. CULINARY STAFF MANAGEMENT (culinary owner)
// ============================================================================

export async function addCulinaryStaffByEmail(params: {
  actorId: string;
  culinaryDonorId: string;
  email: string;
}) {
  const email = params.email.trim().toLowerCase();
  return withTransaction(async (client) => {
    const donor = await assertCanManageDonorFinances(
      client,
      params.actorId,
      params.culinaryDonorId
    );
    if (!donor.culinary_org_id) {
      throw new DomainError("INVALID_ORG", "Bukan dompet UMKM kuliner");
    }
    const targetRes = await client.query<{
      account_id: string;
      display_name: string;
      disabled: boolean;
    }>(
      `SELECT c.account_id, a.display_name, a.disabled
       FROM credential c
       JOIN account a ON a.id = c.account_id
       WHERE c.email = $1`,
      [email]
    );
    if (targetRes.rowCount === 0) {
      throw new DomainError(
        "ACCOUNT_NOT_FOUND",
        "Email akun staf tidak ditemukan. Staf harus mendaftar akun terlebih dahulu."
      );
    }
    const target = targetRes.rows[0];
    if (target.disabled) {
      throw new DomainError("ACCOUNT_DISABLED", "Akun staf sedang nonaktif");
    }
    await client.query(
      `INSERT INTO membership (org_id, user_id, role)
       VALUES ($1, $2, 'staff')
       ON CONFLICT DO NOTHING`,
      [donor.culinary_org_id, target.account_id]
    );
    return {
      userId: target.account_id,
      displayName: target.display_name,
      email,
    };
  });
}

export async function removeCulinaryStaff(params: {
  actorId: string;
  culinaryDonorId: string;
  userId: string;
}) {
  return withTransaction(async (client) => {
    const donor = await assertCanManageDonorFinances(
      client,
      params.actorId,
      params.culinaryDonorId
    );
    if (!donor.culinary_org_id) {
      throw new DomainError("INVALID_ORG", "Bukan dompet UMKM kuliner");
    }
    await client.query(
      `DELETE FROM membership
       WHERE org_id = $1 AND user_id = $2 AND role = 'staff'`,
      [donor.culinary_org_id, params.userId]
    );
    return { removed: true };
  });
}

// ============================================================================
// 6. DEPOSIT SELF-EDIT WHILE REQUESTED (donor)
// ============================================================================

export async function updateRequestedDeposit(params: {
  actorId: string;
  depositId: string;
  addressPrivate: string;
  estimatedL: number;
}) {
  const addressPrivate = params.addressPrivate.trim();
  const estimatedL = Number(Number(params.estimatedL).toFixed(3));
  if (!addressPrivate) {
    throw new DomainError("INVALID_ADDRESS", "Alamat penjemputan wajib diisi");
  }
  if (estimatedL <= 0 || Number.isNaN(estimatedL)) {
    throw new DomainError("INVALID_VOLUME", "Estimasi liter harus lebih dari 0");
  }

  return withTransaction(async (client) => {
    const depRes = await client.query(
      `SELECT d.*, rp.min_l
       FROM deposit d
       JOIN rate_plan rp ON rp.id = d.rate_id
       WHERE d.id = $1
       FOR UPDATE OF d`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];
    await assertCanDepositForDonor(client, params.actorId, dep.donor_id);
    if (dep.status !== "requested") {
      throw new DomainError(
        "INVALID_STATE",
        "Setoran hanya dapat diubah sebelum petugas ditugaskan (status requested)"
      );
    }
    const minL = Number(dep.min_l);
    if (estimatedL < minL) {
      throw new DomainError(
        "BELOW_MINIMUM_LITERS",
        `Estimasi liter tidak boleh kurang dari batas minimum wilayah (${minL.toFixed(3)} L)`
      );
    }
    const upd = await client.query(
      `UPDATE deposit
       SET address_private = $2, estimated_l = $3
       WHERE id = $1
       RETURNING *`,
      [params.depositId, addressPrivate, estimatedL.toFixed(3)]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'deposit', $2, 'updated', 'Penyetor memperbarui alamat/estimasi sebelum penugasan')`,
      [params.actorId, params.depositId]
    );
    return upd.rows[0];
  });
}

// ============================================================================
// 7. MERCHANT OFFERS CRUD (merchant owner/staff)
// ============================================================================

export async function createMerchantOffer(params: {
  actorId: string;
  merchantId: string;
  title: string;
  terms: string;
  reimbursement: number;
  pricePoints: number;
  remaining: number;
  startsAt?: string;
  endsAt?: string;
}) {
  const title = params.title.trim();
  const terms = params.terms.trim();
  const pricePoints = Math.round(Number(params.pricePoints));
  const reimbursement = Math.round(Number(params.reimbursement));
  const remaining = Math.round(Number(params.remaining));
  if (!title || !terms) {
    throw new DomainError("INVALID_OFFER", "Judul dan syarat wajib diisi");
  }
  if (pricePoints <= 0 || reimbursement < 0 || remaining < 0) {
    throw new DomainError("INVALID_OFFER", "Nilai poin, penggantian, atau stok tidak valid");
  }
  const startsAt =
    params.startsAt || new Date(Date.now() - 60_000).toISOString();
  const endsAt =
    params.endsAt ||
    new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  if (new Date(endsAt) <= new Date(startsAt)) {
    throw new DomainError(
      "INVALID_OFFER_DATES",
      "Tanggal berakhir harus lebih akhir daripada tanggal mulai"
    );
  }

  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    assertMerchantAccess(profile, params.merchantId);
    const res = await client.query(
      `INSERT INTO offer (
         merchant_id, title, terms, reimbursement, price_points,
         remaining, active, starts_at, ends_at
       ) VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8)
       RETURNING *`,
      [
        params.merchantId,
        title,
        terms,
        reimbursement,
        pricePoints,
        remaining,
        startsAt,
        endsAt,
      ]
    );
    return res.rows[0];
  });
}

export async function updateMerchantOffer(params: {
  actorId: string;
  offerId: string;
  title: string;
  terms: string;
  pricePoints: number;
  reimbursement: number;
  remaining: number;
  active: boolean;
  startsAt: string;
  endsAt: string;
}) {
  const title = params.title.trim();
  const terms = params.terms.trim();
  const pricePoints = Math.round(Number(params.pricePoints));
  const reimbursement = Math.round(Number(params.reimbursement));
  const remaining = Math.round(Number(params.remaining));
  if (!title || !terms) {
    throw new DomainError("INVALID_OFFER", "Judul dan syarat wajib diisi");
  }
  if (pricePoints <= 0 || reimbursement < 0 || remaining < 0) {
    throw new DomainError("INVALID_OFFER", "Nilai poin, penggantian, atau stok tidak valid");
  }
  if (new Date(params.endsAt) <= new Date(params.startsAt)) {
    throw new DomainError(
      "INVALID_OFFER_DATES",
      "Tanggal berakhir harus lebih akhir daripada tanggal mulai"
    );
  }

  return withTransaction(async (client) => {
    const existing = await client.query<{ merchant_id: string }>(
      `SELECT merchant_id FROM offer WHERE id = $1 FOR UPDATE`,
      [params.offerId]
    );
    if (existing.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Penawaran tidak ditemukan");
    }
    const profile = await getActorProfile(params.actorId, client);
    assertMerchantAccess(profile, existing.rows[0].merchant_id);

    const res = await client.query(
      `UPDATE offer
       SET title = $2, terms = $3, price_points = $4, reimbursement = $5,
           remaining = $6, active = $7, starts_at = $8, ends_at = $9
       WHERE id = $1
       RETURNING *`,
      [
        params.offerId,
        title,
        terms,
        pricePoints,
        reimbursement,
        remaining,
        params.active,
        params.startsAt,
        params.endsAt,
      ]
    );
    return res.rows[0];
  });
}

export async function deleteMerchantOffer(params: {
  actorId: string;
  offerId: string;
}) {
  return withTransaction(async (client) => {
    const existing = await client.query<{ merchant_id: string }>(
      `SELECT merchant_id FROM offer WHERE id = $1 FOR UPDATE`,
      [params.offerId]
    );
    if (existing.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Penawaran tidak ditemukan");
    }
    const profile = await getActorProfile(params.actorId, client);
    assertMerchantAccess(profile, existing.rows[0].merchant_id);

    const vRes = await client.query(
      `SELECT 1 FROM voucher WHERE offer_id = $1 LIMIT 1`,
      [params.offerId]
    );
    if (vRes.rowCount > 0) {
      throw new DomainError(
        "IN_USE",
        "Penawaran sudah memiliki voucher; nonaktifkan saja"
      );
    }
    await client.query(`DELETE FROM offer WHERE id = $1`, [params.offerId]);
    return { deleted: true, id: params.offerId };
  });
}

// ============================================================================
// 8. DRAFT SHIPMENT CRUD (ops)
// ============================================================================

export async function updateDraftShipment(params: {
  actorId: string;
  shipmentId: string;
  batchCode: string;
  processorId: string;
  pathway: "biodiesel" | "bioavtur" | "undetermined";
  allocations: { depositId: string; allocatedL: number }[];
  dispatchNow?: boolean;
}) {
  const batchCode = params.batchCode.trim();
  if (!batchCode) {
    throw new DomainError("INVALID_BATCH_CODE", "Kode batch wajib diisi");
  }

  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);

    const shipRes = await client.query(
      `SELECT * FROM shipment WHERE id = $1 FOR UPDATE`,
      [params.shipmentId]
    );
    if (shipRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Batch pengiriman tidak ditemukan");
    }
    if (shipRes.rows[0].status !== "draft") {
      throw new DomainError(
        "SHIPMENT_FROZEN",
        "Batch yang sudah dikirim atau diterima tidak dapat diubah atau dihapus"
      );
    }

    await client.query(
      `UPDATE shipment SET batch_code = $2, processor_id = $3, pathway = $4 WHERE id = $1`,
      [params.shipmentId, batchCode, params.processorId, params.pathway]
    );

    await client.query(`DELETE FROM shipment_item WHERE shipment_id = $1`, [
      params.shipmentId,
    ]);

    const sorted = [...params.allocations]
      .filter((a) => Number(a.allocatedL) > 0)
      .sort((a, b) => a.depositId.localeCompare(b.depositId));

    for (const item of sorted) {
      const allocL = Number(Number(item.allocatedL).toFixed(3));
      const depRes = await client.query(
        `SELECT d.*, i.accepted_l
         FROM deposit d
         JOIN inspection i ON i.deposit_id = d.id
         WHERE d.id = $1
         FOR UPDATE OF d`,
        [item.depositId]
      );
      if (depRes.rowCount === 0) {
        throw new DomainError(
          "DEPOSIT_NOT_FOUND",
          `Setoran ${item.depositId} tidak ditemukan`
        );
      }
      const dep = depRes.rows[0];
      if (dep.status !== "credited") {
        throw new DomainError(
          "DEPOSIT_NOT_CREDITED",
          "Hanya setoran berstatus credited yang dapat dialokasikan ke batch"
        );
      }
      const otherAllocRes = await client.query(
        `SELECT COALESCE(SUM(allocated_l), 0) AS other_allocated_l
         FROM shipment_item
         WHERE deposit_id = $1 AND shipment_id <> $2`,
        [item.depositId, params.shipmentId]
      );
      const maxAvailable = Number(
        (
          Number(dep.accepted_l) -
          Number(otherAllocRes.rows[0].other_allocated_l)
        ).toFixed(3)
      );
      if (allocL > maxAvailable + 0.0001) {
        throw new DomainError(
          "ALLOCATION_EXCEEDS_ACCEPTED",
          `Alokasi ${allocL} L melampaui sisa liter tersedia (${maxAvailable} L)`
        );
      }
      await client.query(
        `INSERT INTO shipment_item (shipment_id, deposit_id, allocated_l)
         VALUES ($1, $2, $3)`,
        [params.shipmentId, item.depositId, allocL.toFixed(3)]
      );
    }

    if (params.dispatchNow) {
      if (sorted.length === 0) {
        throw new DomainError(
          "EMPTY_SHIPMENT",
          "Batch tidak dapat dikirim tanpa alokasi setoran"
        );
      }
      await client.query(
        `UPDATE shipment SET status = 'sent', dispatched_at = now() WHERE id = $1`,
        [params.shipmentId]
      );
      await client.query(
        `INSERT INTO audit_event (actor_id, entity_type, entity_id, action)
         VALUES ($1, 'shipment', $2, 'sent')`,
        [params.actorId, params.shipmentId]
      );
    }

    const finalShip = await client.query(`SELECT * FROM shipment WHERE id = $1`, [
      params.shipmentId,
    ]);
    const items = await client.query(
      `SELECT * FROM shipment_item WHERE shipment_id = $1 ORDER BY deposit_id ASC`,
      [params.shipmentId]
    );
    return { shipment: finalShip.rows[0], items: items.rows };
  });
}

export async function deleteDraftShipment(params: {
  actorId: string;
  shipmentId: string;
}) {
  return withTransaction(async (client) => {
    await requireOps(client, params.actorId);
    const shipRes = await client.query(
      `SELECT status FROM shipment WHERE id = $1 FOR UPDATE`,
      [params.shipmentId]
    );
    if (shipRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Batch tidak ditemukan");
    }
    if (shipRes.rows[0].status !== "draft") {
      throw new DomainError(
        "SHIPMENT_FROZEN",
        "Hanya batch berstatus draft yang dapat dihapus"
      );
    }
    await client.query(`DELETE FROM shipment_item WHERE shipment_id = $1`, [
      params.shipmentId,
    ]);
    await client.query(`DELETE FROM shipment WHERE id = $1`, [
      params.shipmentId,
    ]);
    return { deleted: true, id: params.shipmentId };
  });
}

// ============================================================================
// 9. BADGE RULES & IMPACT METHODS CRUD (reviewer)
// ============================================================================

export async function createBadgeRule(params: {
  actorId: string;
  version: string;
  windowDays: number;
  minVisits: number;
  minL: number;
  startsAt: string;
}) {
  const version = params.version.trim();
  const windowDays = Math.round(Number(params.windowDays));
  const minVisits = Math.round(Number(params.minVisits));
  const minL = Number(Number(params.minL).toFixed(3));
  if (!version || windowDays <= 0 || minVisits <= 0 || minL <= 0) {
    throw new DomainError(
      "INVALID_BADGE_RULE",
      "Versi aturan wajib diisi dan nilai ambang harus lebih dari 0"
    );
  }
  return withTransaction(async (client) => {
    await requireReviewer(client, params.actorId);
    const res = await client.query(
      `INSERT INTO badge_rule (version, window_days, min_visits, min_l, starts_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [version, windowDays, minVisits, minL.toFixed(3), params.startsAt]
    );
    return res.rows[0];
  });
}

export async function updateBadgeRule(params: {
  actorId: string;
  ruleId: string;
  version: string;
  windowDays: number;
  minVisits: number;
  minL: number;
  startsAt: string;
}) {
  const version = params.version.trim();
  const windowDays = Math.round(Number(params.windowDays));
  const minVisits = Math.round(Number(params.minVisits));
  const minL = Number(Number(params.minL).toFixed(3));
  if (!version || windowDays <= 0 || minVisits <= 0 || minL <= 0) {
    throw new DomainError("INVALID_BADGE_RULE", "Data aturan badge tidak valid");
  }
  return withTransaction(async (client) => {
    await requireReviewer(client, params.actorId);
    const used = await client.query(
      `SELECT 1 FROM badge_award WHERE rule_id = $1 LIMIT 1`,
      [params.ruleId]
    );
    if (used.rowCount > 0) {
      throw new DomainError(
        "IN_USE",
        "Aturan sudah dipakai untuk menerbitkan Green Badge. Buat versi aturan baru."
      );
    }
    const res = await client.query(
      `UPDATE badge_rule
       SET version = $2, window_days = $3, min_visits = $4, min_l = $5, starts_at = $6
       WHERE id = $1
       RETURNING *`,
      [params.ruleId, version, windowDays, minVisits, minL.toFixed(3), params.startsAt]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Aturan badge tidak ditemukan");
    }
    return res.rows[0];
  });
}

export async function deleteBadgeRule(params: {
  actorId: string;
  ruleId: string;
}) {
  return withTransaction(async (client) => {
    await requireReviewer(client, params.actorId);
    const used = await client.query(
      `SELECT 1 FROM badge_award WHERE rule_id = $1 LIMIT 1`,
      [params.ruleId]
    );
    if (used.rowCount > 0) {
      throw new DomainError(
        "IN_USE",
        "Aturan sudah dipakai pada badge_award dan tidak dapat dihapus"
      );
    }
    const res = await client.query(
      `DELETE FROM badge_rule WHERE id = $1 RETURNING id`,
      [params.ruleId]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Aturan badge tidak ditemukan");
    }
    return { deleted: true, id: params.ruleId };
  });
}

export async function updateImpactMethodMetadata(params: {
  actorId: string;
  methodId: string;
  validTo: string | null;
  scopeNote: string;
  source: string;
}) {
  return withTransaction(async (client) => {
    await requireReviewer(client, params.actorId);
    const res = await client.query(
      `UPDATE impact_method
       SET valid_to = $2, scope_note = $3, source = $4
       WHERE id = $1
       RETURNING *`,
      [
        params.methodId,
        params.validTo || null,
        params.scopeNote.trim(),
        params.source.trim(),
      ]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Metode dampak tidak ditemukan");
    }
    return res.rows[0];
  });
}

export async function deleteImpactMethod(params: {
  actorId: string;
  methodId: string;
}) {
  return withTransaction(async (client) => {
    await requireReviewer(client, params.actorId);
    const used = await client.query(
      `SELECT 1 FROM impact_record WHERE method_id = $1 LIMIT 1`,
      [params.methodId]
    );
    if (used.rowCount > 0) {
      throw new DomainError(
        "IN_USE",
        "Metode dampak sudah menghasilkan rekaman perhitungan dan tidak dapat dihapus"
      );
    }
    const res = await client.query(
      `DELETE FROM impact_method WHERE id = $1 RETURNING id`,
      [params.methodId]
    );
    if (res.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Metode dampak tidak ditemukan");
    }
    return { deleted: true, id: params.methodId };
  });
}
