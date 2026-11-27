import crypto from "crypto";
import { DbClient, query, withTransaction } from "./db";
import {
  checkRateLimit,
  CURRENT_KEY_VERSION,
  generateVoucherToken,
  hashVoucherToken,
  maskDestination,
  reconstructVoucherQrToken,
  verifySignedVoucherToken,
} from "./security";

export class DomainError extends Error {
  code: string;
  details?: any;
  constructor(code: string, message: string, details?: any) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export interface ActorMembership {
  org_id: string;
  org_name: string;
  org_kind: "culinary" | "merchant" | "processor" | "operator";
  org_active: boolean;
  org_verified_at: string | null;
  role: "owner" | "staff" | "collector" | "ops" | "finance" | "reviewer";
}

export interface ActorProfile {
  id: string;
  auth_subject: string;
  email: string | null;
  display_name: string;
  disabled: boolean;
  personal_donor_id: string | null;
  culinary_donor_id: string | null;
  culinary_role: "owner" | "staff" | null;
  memberships: ActorMembership[];
}

export async function getActorProfile(
  actorId: string,
  client?: DbClient
): Promise<ActorProfile> {
  const run = client ? client.query.bind(client) : query;
  const qAcc = () =>
    run(
      `SELECT a.id, a.auth_subject, a.display_name, a.disabled,
              c.email, d.id AS personal_donor_id
       FROM account a
       LEFT JOIN credential c ON c.account_id = a.id
       LEFT JOIN donor d ON d.person_id = a.id
       WHERE a.id = $1`,
      [actorId]
    );
  const qMem = () =>
    run(
      `SELECT m.org_id, o.name AS org_name, o.kind AS org_kind, o.active AS org_active,
              o.verified_at AS org_verified_at, m.role, cd.id AS culinary_donor_id
       FROM membership m
       JOIN organization o ON o.id = m.org_id
       LEFT JOIN donor cd ON cd.culinary_org_id = o.id AND o.kind = 'culinary'
       WHERE m.user_id = $1`,
      [actorId]
    );
  const [accRes, memRes] = client
    ? [await qAcc(), await qMem()]
    : await Promise.all([qAcc(), qMem()]);

  if (accRes.rowCount === 0) {
    throw new DomainError("UNAUTHENTICATED", "Akun tidak ditemukan");
  }
  const acc = accRes.rows[0];
  if (acc.disabled) {
    throw new DomainError("ACCOUNT_DISABLED", "Akun dinonaktifkan");
  }

  const culinaryMems = memRes.rows.filter(
    (m: ActorMembership & { culinary_donor_id?: string | null }) =>
      m.org_kind === "culinary" &&
      m.org_active &&
      Boolean(m.culinary_donor_id) &&
      (m.role === "owner" || m.role === "staff")
  );
  const culinaryDonorId = culinaryMems[0]?.culinary_donor_id ?? null;
  const culinaryRole = culinaryDonorId
    ? culinaryMems.some(
        (m: ActorMembership) => m.role === "owner"
      )
      ? "owner"
      : "staff"
    : null;

  return {
    id: acc.id,
    auth_subject: acc.auth_subject,
    email: acc.email ?? null,
    display_name: acc.display_name,
    disabled: acc.disabled,
    personal_donor_id: acc.personal_donor_id ?? null,
    culinary_donor_id: culinaryDonorId,
    culinary_role: culinaryRole,
    memberships: memRes.rows.map(
      ({ culinary_donor_id: _ignored, ...m }: any) => m
    ),
  };
}

export async function assertCanDepositForDonor(
  client: DbClient,
  actorId: string,
  donorId: string
): Promise<{ donor: any; isOwner: boolean }> {
  const profile = await getActorProfile(actorId, client);
  const donorRes = await client.query(`SELECT * FROM donor WHERE id = $1`, [
    donorId,
  ]);
  if (donorRes.rowCount === 0) {
    throw new DomainError("NOT_FOUND", "Dompet penyetor tidak ditemukan");
  }
  const donor = donorRes.rows[0];
  if (donor.person_id === actorId) {
    return { donor, isOwner: true };
  }
  if (donor.culinary_org_id) {
    const mems = profile.memberships.filter(
      (m) =>
        m.org_id === donor.culinary_org_id &&
        m.org_active &&
        m.org_kind === "culinary"
    );
    if (mems.some((m) => m.role === "owner")) {
      return { donor, isOwner: true };
    }
    if (mems.some((m) => m.role === "staff")) {
      return { donor, isOwner: false };
    }
  }
  throw new DomainError(
    "FORBIDDEN",
    "Anda tidak memiliki akses ke akun penyetor ini"
  );
}

export async function assertCanManageDonorFinances(
  client: DbClient,
  actorId: string,
  donorId: string
): Promise<any> {
  const { donor, isOwner } = await assertCanDepositForDonor(
    client,
    actorId,
    donorId
  );
  if (!isOwner) {
    throw new DomainError(
      "FORBIDDEN_STAFF_FINANCE",
      "Untuk akun UMKM kuliner, pencairan saldo dan penukaran poin hanya dapat diajukan oleh pemilik usaha terotorisasi"
    );
  }
  return donor;
}

export function hasOperatorRole(
  profile: ActorProfile,
  role: "ops" | "finance" | "reviewer" | "collector"
): boolean {
  return profile.memberships.some(
    (m) => m.org_kind === "operator" && m.org_active && m.role === role
  );
}

// ============================================================================
// 1. CEK KELAYAKAN & PESAN SLOT PENJEMPUTAN
// ============================================================================

export async function checkEligibility(params: {
  zoneId: string;
  estimatedL: number;
}) {
  const zoneRes = await query(`SELECT * FROM zone WHERE id = $1`, [
    params.zoneId,
  ]);
  if (zoneRes.rowCount === 0 || !zoneRes.rows[0].active) {
    throw new DomainError(
      "ZONE_INACTIVE",
      "Wilayah layanan tidak ditemukan atau belum aktif"
    );
  }
  const zone = zoneRes.rows[0];

  const rateRes = await query(
    `SELECT * FROM rate_plan
     WHERE zone_id = $1 AND starts_at <= now()
     ORDER BY starts_at DESC LIMIT 1`,
    [params.zoneId]
  );
  if (rateRes.rowCount === 0) {
    throw new DomainError(
      "RATE_NOT_FOUND",
      "Tarif wilayah belum tersedia untuk saat ini"
    );
  }
  const rate = rateRes.rows[0];
  const minL = Number(rate.min_l);
  const cashPerL = Number(rate.cash_per_l);
  const pointsPerL = Number(rate.points_per_l);
  const estimatedL = Number(Number(params.estimatedL).toFixed(3));

  const shortfallL =
    estimatedL < minL ? Number((minL - estimatedL).toFixed(3)) : 0;
  const eligible = estimatedL >= minL;

  const slotsRes = await query(
    `SELECT s.id, s.starts_at, s.ends_at, s.capacity,
            COUNT(d.id) FILTER (WHERE d.status NOT IN ('cancelled', 'failed', 'rejected'))::int AS used_count
     FROM collection_slot s
     LEFT JOIN deposit d ON d.slot_id = s.id
     WHERE s.zone_id = $1
     GROUP BY s.id
     ORDER BY s.starts_at ASC`,
    [params.zoneId]
  );

  const slots = slotsRes.rows.map((s) => ({
    id: s.id,
    starts_at: s.starts_at,
    ends_at: s.ends_at,
    capacity: Number(s.capacity),
    used_count: Number(s.used_count),
    available: Number(s.capacity) - Number(s.used_count),
  }));

  return {
    zone,
    rate: {
      id: rate.id,
      min_l: minL,
      cash_per_l: cashPerL,
      points_per_l: pointsPerL,
    },
    estimated_l: estimatedL,
    eligible,
    shortfall_l: shortfallL,
    estimated_cash_idr: Math.round(estimatedL * cashPerL),
    estimated_points: Math.floor(estimatedL * pointsPerL),
    container_requirements:
      "Gunakan jeriken/botol tertutup rapat, bebas campuran air, deterjen, atau sisa makanan kasar.",
    slots,
  };
}

export async function bookSlot(params: {
  actorId: string;
  donorId: string;
  slotId: string;
  requestKey: string;
  addressPrivate: string;
  estimatedL: number;
  expectedCashPerL?: number;
  expectedPointsPerL?: number;
}) {
  return withTransaction(async (client) => {
    await assertCanDepositForDonor(client, params.actorId, params.donorId);

    const estimatedL = Number(Number(params.estimatedL).toFixed(3));
    const cleanedAddress = params.addressPrivate.trim();
    if (!cleanedAddress) {
      throw new DomainError("INVALID_ADDRESS", "Alamat dan patokan wajib diisi");
    }

    // 1. Check idempotency key (donor_id, request_key)
    const existingRes = await client.query(
      `SELECT * FROM deposit WHERE donor_id = $1 AND request_key = $2`,
      [params.donorId, params.requestKey]
    );
    if (existingRes.rowCount > 0) {
      const existing = existingRes.rows[0];
      const sameSlot = existing.slot_id === params.slotId;
      const sameVolume = Number(existing.estimated_l) === estimatedL;
      const sameAddress = existing.address_private === cleanedAddress;
      if (!sameSlot || !sameVolume || !sameAddress) {
        throw new DomainError(
          "IDEMPOTENCY_PAYLOAD_MISMATCH",
          "Permintaan dengan request_key yang sama memiliki detail berbeda"
        );
      }
      return { deposit: existing, idempotentReplay: true };
    }

    // 2. Lock slot row FOR UPDATE
    const slotRes = await client.query(
      `SELECT s.*, z.active AS zone_active, z.name AS zone_name
       FROM collection_slot s
       JOIN zone z ON z.id = s.zone_id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [params.slotId]
    );
    if (slotRes.rowCount === 0) {
      throw new DomainError("SLOT_NOT_FOUND", "Slot penjemputan tidak ditemukan");
    }
    const slot = slotRes.rows[0];
    if (!slot.zone_active) {
      throw new DomainError("ZONE_INACTIVE", "Wilayah layanan sedang tidak aktif");
    }

    // 3. Get latest effective rate_plan for zone
    const rateRes = await client.query(
      `SELECT * FROM rate_plan
       WHERE zone_id = $1 AND starts_at <= now()
       ORDER BY starts_at DESC LIMIT 1`,
      [slot.zone_id]
    );
    if (rateRes.rowCount === 0) {
      throw new DomainError("RATE_NOT_FOUND", "Tarif wilayah belum ditetapkan");
    }
    const rate = rateRes.rows[0];
    const minL = Number(rate.min_l);
    if (estimatedL < minL) {
      throw new DomainError(
        "BELOW_MINIMUM_LITERS",
        `Volume kurang ${(minL - estimatedL).toFixed(2)} L dari batas minimum ${minL} L`,
        { shortfall_l: Number((minL - estimatedL).toFixed(3)), min_l: minL }
      );
    }

    // 4. Verify rate hasn't changed since user preview
    if (
      (params.expectedCashPerL !== undefined &&
        Number(rate.cash_per_l) !== Number(params.expectedCashPerL)) ||
      (params.expectedPointsPerL !== undefined &&
        Number(rate.points_per_l) !== Number(params.expectedPointsPerL))
    ) {
      throw new DomainError(
        "RATE_CHANGED_REAPPROVAL_REQUIRED",
        "Tarif telah berubah sejak pratinjau. Silakan tinjau dan setujui tarif terbaru.",
        {
          latest_cash_per_l: Number(rate.cash_per_l),
          latest_points_per_l: Number(rate.points_per_l),
        }
      );
    }

    // 5. Check active requests against slot capacity
    const countRes = await client.query(
      `SELECT COUNT(*)::int AS active_count
       FROM deposit
       WHERE slot_id = $1 AND status NOT IN ('cancelled', 'failed', 'rejected')`,
      [params.slotId]
    );
    const activeCount = Number(countRes.rows[0].active_count);
    if (activeCount >= Number(slot.capacity)) {
      const altSlotsRes = await client.query(
        `SELECT s.id, s.starts_at, s.ends_at, s.capacity,
                COUNT(d.id) FILTER (WHERE d.status NOT IN ('cancelled', 'failed', 'rejected'))::int AS used_count
         FROM collection_slot s
         LEFT JOIN deposit d ON d.slot_id = s.id
         WHERE s.zone_id = $1 AND s.id <> $2
         GROUP BY s.id
         HAVING COUNT(d.id) FILTER (WHERE d.status NOT IN ('cancelled', 'failed', 'rejected')) < s.capacity
         ORDER BY s.starts_at ASC`,
        [slot.zone_id, params.slotId]
      );
      throw new DomainError(
        "SLOT_FULL",
        "Slot penjemputan sudah penuh. Silakan pilih slot alternatif yang tersedia.",
        {
          alternativeSlots: altSlotsRes.rows.map((a) => ({
            id: a.id,
            starts_at: a.starts_at,
            ends_at: a.ends_at,
            available: Number(a.capacity) - Number(a.used_count),
          })),
        }
      );
    }

    // 6. Insert deposit copying current tariff
    const insertRes = await client.query(
      `INSERT INTO deposit (
        donor_id, slot_id, rate_id, created_by, request_key,
        address_private, estimated_l, cash_per_l, points_per_l, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'requested')
      RETURNING *`,
      [
        params.donorId,
        params.slotId,
        rate.id,
        params.actorId,
        params.requestKey,
        cleanedAddress,
        estimatedL.toFixed(3),
        rate.cash_per_l,
        rate.points_per_l,
      ]
    );
    const deposit = insertRes.rows[0];

    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, request_key)
       VALUES ($1, 'deposit', $2, 'requested', $3)`,
      [params.actorId, deposit.id, params.requestKey]
    );

    return { deposit, idempotentReplay: false };
  });
}

// ============================================================================
// 2. PENUGASAN PETUGAS, TRANSISI STATUS, PEMERIKSAAN MUTU, & PERSETUJUAN
// ============================================================================

export async function assignCollector(params: {
  actorId: string;
  depositId: string;
  collectorId: string;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    if (!hasOperatorRole(profile, "ops")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya operasional yang dapat menugaskan petugas"
      );
    }
    const collectorProfile = await getActorProfile(params.collectorId, client);
    if (!hasOperatorRole(collectorProfile, "collector")) {
      throw new DomainError(
        "INVALID_COLLECTOR",
        "Akun yang dipilih bukan petugas pengumpulan aktif"
      );
    }

    const depRes = await client.query(
      `SELECT * FROM deposit WHERE id = $1 FOR UPDATE`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];
    if (!["requested", "assigned"].includes(dep.status)) {
      throw new DomainError(
        "INVALID_STATE_TRANSITION",
        `Tidak dapat menugaskan petugas pada status ${dep.status}`
      );
    }

    const upd = await client.query(
      `UPDATE deposit SET collector_id = $1, status = 'assigned' WHERE id = $2 RETURNING *`,
      [params.collectorId, params.depositId]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'deposit', $2, 'assigned', $3)`,
      [
        params.actorId,
        params.depositId,
        `assigned_to:${params.collectorId}`,
      ]
    );
    return upd.rows[0];
  });
}

export async function markCollectorEnRoute(params: {
  actorId: string;
  depositId: string;
}) {
  return withTransaction(async (client) => {
    const depRes = await client.query(
      `SELECT * FROM deposit WHERE id = $1 FOR UPDATE`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];
    const profile = await getActorProfile(params.actorId, client);
    const isOps = hasOperatorRole(profile, "ops");
    if (dep.collector_id !== params.actorId && !isOps) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya petugas yang ditugaskan yang dapat memulai perjalanan"
      );
    }
    if (dep.status !== "assigned") {
      throw new DomainError(
        "INVALID_STATE_TRANSITION",
        `Transisi ke en_route hanya diizinkan dari status assigned (saat ini: ${dep.status})`
      );
    }

    const upd = await client.query(
      `UPDATE deposit SET status = 'en_route' WHERE id = $1 RETURNING *`,
      [params.depositId]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action)
       VALUES ($1, 'deposit', $2, 'en_route')`,
      [params.actorId, params.depositId]
    );
    return upd.rows[0];
  });
}

export async function cancelDeposit(params: {
  actorId: string;
  depositId: string;
  reason?: string;
}) {
  return withTransaction(async (client) => {
    const depRes = await client.query(
      `SELECT * FROM deposit WHERE id = $1 FOR UPDATE`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];

    const profile = await getActorProfile(params.actorId, client);
    const isOps = hasOperatorRole(profile, "ops");
    if (!isOps) {
      await assertCanDepositForDonor(client, params.actorId, dep.donor_id);
    }

    // PRD: "Penyetor boleh membatalkan hingga petugas berangkat. Pembatalan melepaskan reservasi."
    if (!["requested", "assigned"].includes(dep.status)) {
      throw new DomainError(
        "CANNOT_CANCEL_AFTER_DEPARTURE",
        "Setoran tidak dapat dibatalkan setelah petugas berangkat (en_route) atau diproses"
      );
    }

    const upd = await client.query(
      `UPDATE deposit SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [params.depositId]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'deposit', $2, 'cancelled', $3)`,
      [params.actorId, params.depositId, params.reason || "Dibatalkan oleh pengguna"]
    );
    return upd.rows[0];
  });
}

export async function markPickupFailed(params: {
  actorId: string;
  depositId: string;
  reason: string;
}) {
  return withTransaction(async (client) => {
    const reason = params.reason?.trim();
    if (!reason) {
      throw new DomainError(
        "REASON_REQUIRED",
        "Kunjungan gagal wajib mencantumkan alasan"
      );
    }
    const depRes = await client.query(
      `SELECT * FROM deposit WHERE id = $1 FOR UPDATE`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];
    const profile = await getActorProfile(params.actorId, client);
    if (dep.collector_id !== params.actorId && !hasOperatorRole(profile, "ops")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya petugas aktif pada tugas ini yang dapat mencatat kunjungan gagal"
      );
    }
    if (dep.status !== "en_route") {
      throw new DomainError(
        "INVALID_STATE_TRANSITION",
        "Status gagal dijemput hanya diizinkan dari status dalam perjalanan (en_route)"
      );
    }

    const upd = await client.query(
      `UPDATE deposit SET status = 'failed' WHERE id = $1 RETURNING *`,
      [params.depositId]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'deposit', $2, 'failed', $3)`,
      [params.actorId, params.depositId, reason]
    );
    return upd.rows[0];
  });
}

export async function recordInspection(params: {
  actorId: string;
  depositId: string;
  offeredL: number;
  acceptedL: number;
  rejectedL: number;
  method?: string;
  reason?: string;
}) {
  return withTransaction(async (client) => {
    const depRes = await client.query(
      `SELECT * FROM deposit WHERE id = $1 FOR UPDATE`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];

    if (dep.collector_id !== params.actorId) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya petugas pengumpulan yang sedang ditugaskan pada setoran ini yang dapat mencatat hasil ukur"
      );
    }

    if (!["en_route", "awaiting_approval"].includes(dep.status)) {
      throw new DomainError(
        "INVALID_STATE_TRANSITION",
        `Pemeriksaan hanya dapat dicatat saat petugas dalam perjalanan atau ukur ulang sebelum persetujuan (status: ${dep.status})`
      );
    }

    const offeredL = Number(Number(params.offeredL).toFixed(3));
    const acceptedL = Number(Number(params.acceptedL).toFixed(3));
    const rejectedL = Number(Number(params.rejectedL).toFixed(3));

    if (offeredL <= 0 || acceptedL < 0 || rejectedL < 0) {
      throw new DomainError("INVALID_VOLUME", "Volume pengukuran tidak valid");
    }
    if (Math.abs(offeredL - (acceptedL + rejectedL)) > 0.0001) {
      throw new DomainError(
        "VOLUME_MISMATCH",
        "Jumlah liter diterima + ditolak harus sama persis dengan liter diserahkan"
      );
    }
    const reason = params.reason?.trim() || null;
    if (rejectedL > 0 && !reason) {
      throw new DomainError(
        "REASON_REQUIRED",
        "Penolakan sebagian atau seluruh volume wajib menyertakan alasan mutu/wadah"
      );
    }

    const method =
      params.method?.trim() || "Gelas/Wadah Ukur Volumetrik Terkalibrasi (L)";

    const existingInsp = await client.query(
      `SELECT * FROM inspection WHERE deposit_id = $1 FOR UPDATE`,
      [params.depositId]
    );

    const isRemeasure = existingInsp.rowCount > 0;

    if (isRemeasure) {
      await client.query(
        `UPDATE inspection
         SET offered_l = $2, accepted_l = $3, rejected_l = $4,
             method = $5, reason = $6, measured_by = $7, measured_at = now()
         WHERE deposit_id = $1`,
        [
          params.depositId,
          offeredL.toFixed(3),
          acceptedL.toFixed(3),
          rejectedL.toFixed(3),
          method,
          reason,
          params.actorId,
        ]
      );
    } else {
      await client.query(
        `INSERT INTO inspection (
          deposit_id, offered_l, accepted_l, rejected_l, method, reason, measured_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          params.depositId,
          offeredL.toFixed(3),
          acceptedL.toFixed(3),
          rejectedL.toFixed(3),
          method,
          reason,
          params.actorId,
        ]
      );
    }

    // PRD: "Jika seluruh volume ditolak, tutup sebagai Ditolak tanpa kredit."
    const nextStatus = acceptedL === 0 ? "rejected" : "awaiting_approval";
    const updDep = await client.query(
      `UPDATE deposit SET status = $2 WHERE id = $1 RETURNING *`,
      [params.depositId, nextStatus]
    );

    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'deposit', $2, $3, $4)`,
      [
        params.actorId,
        params.depositId,
        acceptedL === 0
          ? "rejected"
          : isRemeasure
            ? "remeasured"
            : "inspected",
        reason || `accepted:${acceptedL.toFixed(3)}L`,
      ]
    );

    const inspRes = await client.query(
      `SELECT * FROM inspection WHERE deposit_id = $1`,
      [params.depositId]
    );

    return {
      deposit: updDep.rows[0],
      inspection: inspRes.rows[0],
      preview_cash_idr: Math.round(acceptedL * Number(dep.cash_per_l)),
      preview_points: Math.floor(acceptedL * Number(dep.points_per_l)),
    };
  });
}

export async function rejectHandoverDuringApproval(params: {
  actorId: string;
  depositId: string;
  reason: string;
}) {
  return withTransaction(async (client) => {
    const reason = params.reason?.trim();
    if (!reason) {
      throw new DomainError(
        "REASON_REQUIRED",
        "Pembatalan serah terima saat menunggu persetujuan wajib mencantumkan alasan"
      );
    }
    const depRes = await client.query(
      `SELECT * FROM deposit WHERE id = $1 FOR UPDATE`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];
    if (dep.status !== "awaiting_approval") {
      throw new DomainError(
        "INVALID_STATE_TRANSITION",
        "Hanya setoran berstatus awaiting_approval yang dapat ditolak pada tahap serah terima"
      );
    }

    const isCollector = dep.collector_id === params.actorId;
    if (!isCollector) {
      await assertCanDepositForDonor(client, params.actorId, dep.donor_id);
    }

    const upd = await client.query(
      `UPDATE deposit SET status = 'rejected' WHERE id = $1 RETURNING *`,
      [params.depositId]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'deposit', $2, 'rejected_at_handover', $3)`,
      [params.actorId, params.depositId, reason]
    );
    return upd.rows[0];
  });
}

/**
 * Invokes the PostgreSQL stored function `credit_deposit(p_deposit, p_actor)` from `JelantahKu_PostgreSQL.sql`,
 * then immediately processes the outbox effects (water impact calculation & badge evaluation) atomically.
 */
export async function approveDeposit(params: {
  actorId: string;
  depositId: string;
}) {
  const res = await withTransaction(async (client) => {
    const creditRes = await client.query<{ entry_id: string }>(
      `SELECT credit_deposit($1, $2) AS entry_id`,
      [params.depositId, params.actorId]
    );
    const entryId = creditRes.rows[0].entry_id;

    // Compute water impact if approved method is active
    await computeWaterImpactInTx(client, params.depositId);

    // Evaluate Green Badge for culinary donor if applicable
    const depRes = await client.query(`SELECT * FROM deposit WHERE id = $1`, [
      params.depositId,
    ]);
    const deposit = depRes.rows[0];
    await evaluateGreenBadgeInTx(client, deposit.donor_id);

    const entryRes = await client.query(
      `SELECT * FROM wallet_entry WHERE id = $1`,
      [entryId]
    );
    const inspRes = await client.query(
      `SELECT * FROM inspection WHERE deposit_id = $1`,
      [params.depositId]
    );

    return {
      entryId,
      walletEntry: entryRes.rows[0],
      deposit,
      inspection: inspRes.rows[0],
    };
  });

  return res;
}

/**
 * Fetches deposit detail enforcing strict per-object access control:
 * - Donor owner/staff can view their own deposit.
 * - Collector can view ONLY while assigned AND status is active ('assigned', 'en_route', 'awaiting_approval').
 *   Once task completes ('credited', 'cancelled', 'failed', 'rejected') or is reassigned, collector loses access!
 * - Operator ops/finance/reviewer can view operational details.
 */
export async function getDepositDetailForActor(params: {
  actorId: string;
  depositId: string;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    const depRes = await client.query(
      `SELECT d.*, z.name AS zone_name, s.starts_at AS slot_starts_at, s.ends_at AS slot_ends_at,
              c.display_name AS collector_name
       FROM deposit d
       JOIN collection_slot s ON s.id = d.slot_id
       JOIN zone z ON z.id = s.zone_id
       LEFT JOIN account c ON c.id = d.collector_id
       WHERE d.id = $1`,
      [params.depositId]
    );
    if (depRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Setoran tidak ditemukan");
    }
    const dep = depRes.rows[0];

    const isOps =
      hasOperatorRole(profile, "ops") ||
      hasOperatorRole(profile, "finance") ||
      hasOperatorRole(profile, "reviewer");

    let isAuthorizedDonor = false;
    try {
      await assertCanDepositForDonor(client, params.actorId, dep.donor_id);
      isAuthorizedDonor = true;
    } catch {
      isAuthorizedDonor = false;
    }

    const isActiveAssignedCollector =
      dep.collector_id === params.actorId &&
      ["assigned", "en_route", "awaiting_approval"].includes(dep.status);

    if (!isAuthorizedDonor && !isActiveAssignedCollector && !isOps) {
      throw new DomainError(
        "FORBIDDEN",
        "Anda tidak memiliki hak akses untuk membuka detail setoran atau alamat ini"
      );
    }

    const inspRes = await client.query(
      `SELECT * FROM inspection WHERE deposit_id = $1`,
      [params.depositId]
    );
    const earnRes = await client.query(
      `SELECT * FROM wallet_entry WHERE deposit_id = $1 AND kind = 'earn'`,
      [params.depositId]
    );
    const waterImpactRes = await client.query(
      `SELECT ir.*, im.version AS method_version, im.unit, im.scope_note, im.source
       FROM impact_record ir
       JOIN impact_method im ON im.id = ir.method_id
       WHERE ir.deposit_id = $1 AND ir.shipment_id IS NULL AND ir.superseded_at IS NULL`,
      [params.depositId]
    );
    const auditRes = await client.query(
      `SELECT ae.*, a.display_name AS actor_name
       FROM audit_event ae
       LEFT JOIN account a ON a.id = ae.actor_id
       WHERE ae.entity_type = 'deposit' AND ae.entity_id = $1
       ORDER BY ae.created_at ASC`,
      [params.depositId]
    );

    return {
      deposit: dep,
      inspection: inspRes.rows[0] || null,
      receipt_wallet_entry: earnRes.rows[0] || null,
      water_impact: waterImpactRes.rows[0] || null,
      audit_trail: auditRes.rows,
    };
  });
}

// ============================================================================
// 3. DOMPET, SALDO RUPIAH, GREEN POINTS, & PENCAIRAN (PAYOUT)
// ============================================================================

export async function getWalletDashboard(params: {
  actorId: string;
  donorId: string;
}) {
  return withTransaction(async (client) => {
    const { donor, isOwner } = await assertCanDepositForDonor(
      client,
      params.actorId,
      params.donorId
    );
    const balRes = await client.query(
      `SELECT * FROM wallet_balance WHERE donor_id = $1`,
      [params.donorId]
    );
    const bal = balRes.rows[0] || {
      donor_id: params.donorId,
      available_idr: 0,
      held_idr: 0,
      available_points: 0,
    };

    const entriesRes = await client.query(
      `SELECT * FROM wallet_entry WHERE donor_id = $1 ORDER BY created_at DESC, id DESC`,
      [params.donorId]
    );
    const payoutsRes = await client.query(
      `SELECT * FROM payout WHERE donor_id = $1 ORDER BY created_at DESC`,
      [params.donorId]
    );
    const vouchersRes = await client.query(
      `SELECT v.*, o.title AS offer_title, o.terms AS offer_terms, org.name AS merchant_name
       FROM voucher v
       JOIN offer o ON o.id = v.offer_id
       JOIN organization org ON org.id = o.merchant_id
       WHERE v.donor_id = $1
       ORDER BY v.created_at DESC`,
      [params.donorId]
    );

    return {
      donor,
      can_manage_finances: isOwner,
      balance: {
        available_idr: Number(bal.available_idr),
        held_idr: Number(bal.held_idr),
        available_points: Number(bal.available_points),
      },
      ledger: entriesRes.rows.map((e) => ({
        ...e,
        cash_delta: Number(e.cash_delta),
        held_delta: Number(e.held_delta),
        points_delta: Number(e.points_delta),
      })),
      payouts: payoutsRes.rows.map((p) => ({
        ...p,
        amount: Number(p.amount),
      })),
      vouchers: vouchersRes.rows.map((v) => ({
        ...v,
        points_cost: Number(v.points_cost),
        reimbursement: Number(v.reimbursement),
        qr_token:
          v.status === "issued"
            ? reconstructVoucherQrToken(v.id, Number(v.token_key_version))
            : null,
      })),
    };
  });
}

export async function requestPayout(params: {
  actorId: string;
  donorId: string;
  amount: number;
  destination: string;
  requestKey: string;
}) {
  return withTransaction(async (client) => {
    await assertCanManageDonorFinances(client, params.actorId, params.donorId);

    // Lock donor row before checking balance or writing wallet_entry
    await client.query(`SELECT 1 FROM donor WHERE id = $1 FOR UPDATE`, [
      params.donorId,
    ]);

    const amount = Math.round(Number(params.amount));
    if (amount <= 0) {
      throw new DomainError("INVALID_AMOUNT", "Nominal pencairan harus positif");
    }

    // Check idempotency
    const existingRes = await client.query(
      `SELECT * FROM payout WHERE donor_id = $1 AND request_key = $2`,
      [params.donorId, params.requestKey]
    );
    if (existingRes.rowCount > 0) {
      const existing = existingRes.rows[0];
      if (Number(existing.amount) !== amount) {
        throw new DomainError(
          "IDEMPOTENCY_PAYLOAD_MISMATCH",
          "Request key pencairan sudah dipakai dengan nominal berbeda"
        );
      }
      return { payout: existing, idempotentReplay: true };
    }

    const balRes = await client.query(
      `SELECT * FROM wallet_balance WHERE donor_id = $1`,
      [params.donorId]
    );
    const availableIdr = Number(balRes.rows[0]?.available_idr ?? 0);
    if (availableIdr < amount) {
      throw new DomainError(
        "INSUFFICIENT_BALANCE",
        `Saldo tersedia (Rp${availableIdr.toLocaleString("id-ID")}) tidak mencukupi untuk pencairan Rp${amount.toLocaleString("id-ID")}`
      );
    }

    const maskedDest = maskDestination(params.destination);
    const payoutRes = await client.query(
      `INSERT INTO payout (donor_id, amount, destination_token, status, request_key)
       VALUES ($1, $2, $3, 'held', $4)
       RETURNING *`,
      [params.donorId, amount, maskedDest, params.requestKey]
    );
    const payout = payoutRes.rows[0];

    await client.query(
      `INSERT INTO wallet_entry (donor_id, payout_id, kind, cash_delta, held_delta, points_delta)
       VALUES ($1, $2, 'hold', $3, $4, 0)`,
      [params.donorId, payout.id, -amount, amount]
    );

    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, request_key)
       VALUES ($1, 'payout', $2, 'held', $3)`,
      [params.actorId, payout.id, params.requestKey]
    );
    await client.query(
      `INSERT INTO outbox (event_type, entity_id, event_key, payload)
       VALUES ('payout.requested', $1, $2, $3)`,
      [
        payout.id,
        `payout.hold:${payout.id}`,
        JSON.stringify({ payout_id: payout.id, amount }),
      ]
    );

    return { payout, idempotentReplay: false };
  });
}

export async function resolvePayout(params: {
  actorId: string;
  payoutId: string;
  outcome: "processing" | "review" | "paid" | "failed";
  externalRef?: string;
  reason?: string;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    if (!hasOperatorRole(profile, "finance")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya bagian keuangan yang dapat memproses dan menyelesaikan pencairan"
      );
    }

    const payoutRes = await client.query(
      `SELECT * FROM payout WHERE id = $1 FOR UPDATE`,
      [params.payoutId]
    );
    if (payoutRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Data pencairan tidak ditemukan");
    }
    const payout = payoutRes.rows[0];

    // Lock donor row for journal consistency
    await client.query(`SELECT 1 FROM donor WHERE id = $1 FOR UPDATE`, [
      payout.donor_id,
    ]);

    const amount = Number(payout.amount);

    // Handle uncertain or in-flight transfer states: balance stays held!
    if (params.outcome === "processing" || params.outcome === "review") {
      if (payout.status === "paid" || payout.status === "failed") {
        throw new DomainError(
          "ALREADY_FINALIZED",
          `Pencairan sudah selesai dengan status ${payout.status}`
        );
      }
      const upd = await client.query(
        `UPDATE payout SET status = $2 WHERE id = $1 RETURNING *`,
        [params.payoutId, params.outcome]
      );
      await client.query(
        `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
         VALUES ($1, 'payout', $2, $3, $4)`,
        [
          params.actorId,
          params.payoutId,
          params.outcome,
          params.reason || "Menunggu rekonsiliasi bukti transfer",
        ]
      );
      return { payout: upd.rows[0], idempotentReplay: false };
    }

    if (params.outcome === "paid") {
      const extRef = params.externalRef?.trim();
      if (!extRef) {
        throw new DomainError(
          "EXTERNAL_REF_REQUIRED",
          "Konfirmasi transfer berhasil wajib menyertakan referensi bukti transfer (external_ref)"
        );
      }
      if (payout.status === "paid") {
        return { payout, idempotentReplay: true };
      }
      if (payout.status === "failed") {
        throw new DomainError(
          "CONFLICT_FINAL_STATE",
          "Pencairan yang sudah gagal dan dilepas dananya tidak dapat diubah menjadi paid"
        );
      }

      await client.query(
        `INSERT INTO wallet_entry (donor_id, payout_id, kind, cash_delta, held_delta, points_delta)
         VALUES ($1, $2, 'pay', 0, $3, 0)`,
        [payout.donor_id, payout.id, -amount]
      );
      const upd = await client.query(
        `UPDATE payout SET status = 'paid', external_ref = $2 WHERE id = $1 RETURNING *`,
        [payout.id, extRef]
      );
      await client.query(
        `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
         VALUES ($1, 'payout', $2, 'paid', $3)`,
        [params.actorId, payout.id, `ref:${extRef}`]
      );
      return { payout: upd.rows[0], idempotentReplay: false };
    }

    if (params.outcome === "failed") {
      if (payout.status === "failed") {
        return { payout, idempotentReplay: true };
      }
      if (payout.status === "paid") {
        throw new DomainError(
          "CONFLICT_FINAL_STATE",
          "Pencairan yang sudah dibayar tidak dapat dilepas kembali"
        );
      }
      await client.query(
        `INSERT INTO wallet_entry (donor_id, payout_id, kind, cash_delta, held_delta, points_delta)
         VALUES ($1, $2, 'release', $3, $4, 0)`,
        [payout.donor_id, payout.id, amount, -amount]
      );
      const upd = await client.query(
        `UPDATE payout SET status = 'failed' WHERE id = $1 RETURNING *`,
        [payout.id]
      );
      await client.query(
        `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
         VALUES ($1, 'payout', $2, 'failed_released', $3)`,
        [
          params.actorId,
          payout.id,
          params.reason || "Kegagalan transfer terkonfirmasi",
        ]
      );
      return { payout: upd.rows[0], idempotentReplay: false };
    }

    throw new DomainError("INVALID_OUTCOME", "Hasil pencairan tidak dikenal");
  });
}

// ============================================================================
// 4. KATALOG MERCHANT, PENERBITAN VOUCHER, PENGGUNAAN, KEDALUWARSA & SETTLEMENT
// ============================================================================

export async function redeemOffer(params: {
  actorId: string;
  donorId: string;
  offerId: string;
  requestKey: string;
  expiresAt?: string;
}) {
  return withTransaction(async (client) => {
    await assertCanManageDonorFinances(client, params.actorId, params.donorId);

    // Consistent locking order: donor first, then offer
    await client.query(`SELECT 1 FROM donor WHERE id = $1 FOR UPDATE`, [
      params.donorId,
    ]);
    const offerRes = await client.query(
      `SELECT * FROM offer WHERE id = $1 FOR UPDATE`,
      [params.offerId]
    );
    if (offerRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Penawaran katalog tidak ditemukan");
    }
    const offer = offerRes.rows[0];

    // Check idempotency
    const existingRes = await client.query(
      `SELECT * FROM voucher WHERE donor_id = $1 AND request_key = $2`,
      [params.donorId, params.requestKey]
    );
    if (existingRes.rowCount > 0) {
      const existing = existingRes.rows[0];
      if (existing.offer_id !== params.offerId) {
        throw new DomainError(
          "IDEMPOTENCY_PAYLOAD_MISMATCH",
          "Request key penukaran sudah dipakai untuk penawaran berbeda"
        );
      }
      return {
        voucher: existing,
        qrToken: reconstructVoucherQrToken(
          existing.id,
          Number(existing.token_key_version)
        ),
        idempotentReplay: true,
      };
    }

    const nowRes = await client.query(`SELECT now() AS current_time`);
    const now = new Date(nowRes.rows[0].current_time);
    if (
      !offer.active ||
      now < new Date(offer.starts_at) ||
      now > new Date(offer.ends_at)
    ) {
      throw new DomainError(
        "OFFER_INACTIVE",
        "Penawaran merchant sedang tidak aktif atau di luar masa promosi"
      );
    }
    if (Number(offer.remaining) <= 0) {
      throw new DomainError("OFFER_OUT_OF_STOCK", "Kuota voucher sudah habis");
    }

    const balRes = await client.query(
      `SELECT * FROM wallet_balance WHERE donor_id = $1`,
      [params.donorId]
    );
    const availablePoints = Number(balRes.rows[0]?.available_points ?? 0);
    const pricePoints = Number(offer.price_points);
    if (availablePoints < pricePoints) {
      throw new DomainError(
        "INSUFFICIENT_POINTS",
        `Green Points tidak cukup (tersedia: ${availablePoints} poin, dibutuhkan: ${pricePoints} poin)`
      );
    }

    // Deduct stock
    await client.query(
      `UPDATE offer SET remaining = remaining - 1 WHERE id = $1`,
      [params.offerId]
    );

    const voucherId = crypto.randomUUID();
    const { qrToken, tokenHash, keyVersion } = generateVoucherToken(
      voucherId,
      CURRENT_KEY_VERSION
    );

    const expiresAt =
      params.expiresAt ||
      new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();

    const voucherRes = await client.query(
      `INSERT INTO voucher (
        id, donor_id, offer_id, token_key_version, token_hash,
        points_cost, reimbursement, request_key, expires_at, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'issued')
      RETURNING *`,
      [
        voucherId,
        params.donorId,
        params.offerId,
        keyVersion,
        tokenHash,
        pricePoints,
        offer.reimbursement,
        params.requestKey,
        expiresAt,
      ]
    );
    const voucher = voucherRes.rows[0];

    await client.query(
      `INSERT INTO wallet_entry (donor_id, voucher_id, kind, cash_delta, held_delta, points_delta)
       VALUES ($1, $2, 'redeem', 0, 0, $3)`,
      [params.donorId, voucher.id, -pricePoints]
    );

    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, request_key)
       VALUES ($1, 'voucher', $2, 'issued', $3)`,
      [params.actorId, voucher.id, params.requestKey]
    );

    return { voucher, qrToken, idempotentReplay: false };
  });
}

async function expireSingleVoucherInTx(
  client: DbClient,
  voucher: any,
  offer: any,
  serverNow: Date,
  actorId: string | null
) {
  // Lock donor before refunding points
  await client.query(`SELECT 1 FROM donor WHERE id = $1 FOR UPDATE`, [
    voucher.donor_id,
  ]);

  await client.query(`UPDATE voucher SET status = 'expired' WHERE id = $1`, [
    voucher.id,
  ]);

  await client.query(
    `INSERT INTO wallet_entry (donor_id, voucher_id, kind, cash_delta, held_delta, points_delta)
     VALUES ($1, $2, 'refund', 0, 0, $3)`,
    [voucher.donor_id, voucher.id, Number(voucher.points_cost)]
  );

  // Restore offer quota if promotion is still active
  if (
    offer.active &&
    serverNow >= new Date(offer.starts_at) &&
    serverNow <= new Date(offer.ends_at)
  ) {
    await client.query(
      `UPDATE offer SET remaining = remaining + 1 WHERE id = $1`,
      [offer.id]
    );
  }

  await client.query(
    `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
     VALUES ($1, 'voucher', $2, 'expired_refunded', 'Kedaluwarsa otomatis dan poin dikembalikan')`,
    [actorId, voucher.id]
  );
}

export async function validateOrUseVoucher(params: {
  actorId: string;
  merchantId: string;
  tokenOrCode: string;
  confirmUse: boolean;
  referenceTime?: string;
}) {
  const rate = checkRateLimit(`voucher_scan:${params.actorId}`, 30, 60_000);
  if (!rate.allowed) {
    throw new DomainError(
      "RATE_LIMITED",
      "Terlalu banyak percobaan validasi voucher. Silakan tunggu 1 menit."
    );
  }

  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    const isMerchantMember = profile.memberships.some(
      (m) =>
        m.org_id === params.merchantId &&
        m.org_kind === "merchant" &&
        m.org_active &&
        (m.role === "owner" || m.role === "staff")
    );
    if (!isMerchantMember) {
      throw new DomainError(
        "FORBIDDEN",
        "Akun Anda tidak terafiliasi dengan merchant UMKM ini"
      );
    }

    const raw = params.tokenOrCode.trim();
    let tokenHash: string | null = null;
    let voucherIdLookup: string | null = null;

    if (raw.startsWith("v") && raw.includes(".")) {
      const verified = verifySignedVoucherToken(raw);
      if (!verified.valid || !verified.tokenHash) {
        throw new DomainError("INVALID_VOUCHER_TOKEN", "Token QR voucher tidak sah");
      }
      tokenHash = verified.tokenHash;
    } else if (/^[0-9a-fA-F-]{36}$/.test(raw)) {
      voucherIdLookup = raw;
    } else {
      tokenHash = hashVoucherToken(raw);
    }

    // Lock voucher row FOR UPDATE (same lock used by expiration job!)
    const vRes = tokenHash
      ? await client.query(
          `SELECT * FROM voucher WHERE token_hash = $1 FOR UPDATE`,
          [tokenHash]
        )
      : await client.query(`SELECT * FROM voucher WHERE id = $1 FOR UPDATE`, [
          voucherIdLookup,
        ]);

    if (vRes.rowCount === 0) {
      throw new DomainError("VOUCHER_NOT_FOUND", "Voucher tidak ditemukan");
    }
    const voucher = vRes.rows[0];

    const offerRes = await client.query(
      `SELECT * FROM offer WHERE id = $1 FOR UPDATE`,
      [voucher.offer_id]
    );
    const offer = offerRes.rows[0];

    // Check merchant affiliation
    if (offer.merchant_id !== params.merchantId) {
      throw new DomainError(
        "WRONG_MERCHANT",
        "Merchant lain tidak dapat menggunakan voucher ini"
      );
    }

    const nowRes = await client.query(`SELECT now() AS current_time`);
    const serverNow = params.referenceTime
      ? new Date(params.referenceTime)
      : new Date(nowRes.rows[0].current_time);

    // PRD: "Pemindaian kedua menampilkan 'sudah digunakan' beserta waktu pertama."
    if (voucher.status === "used") {
      return {
        outcome: "already_used" as const,
        message: `Sudah digunakan pada ${new Date(voucher.used_at).toLocaleString("id-ID")}`,
        used_at: voucher.used_at,
        voucher,
        offer,
      };
    }

    if (voucher.status === "expired") {
      return {
        outcome: "expired" as const,
        message: "Voucher telah kedaluwarsa dan poin sudah dikembalikan ke penyetor",
        voucher,
        offer,
      };
    }

    if (voucher.status === "void") {
      return {
        outcome: "void" as const,
        message: "Voucher dibatalkan (void)",
        voucher,
        offer,
      };
    }

    // Check expiration at scan time using server clock
    if (serverNow >= new Date(voucher.expires_at)) {
      await expireSingleVoucherInTx(
        client,
        voucher,
        offer,
        serverNow,
        params.actorId
      );
      const updatedV = await client.query(`SELECT * FROM voucher WHERE id = $1`, [
        voucher.id,
      ]);
      return {
        outcome: "expired_now" as const,
        message:
          "Voucher kedaluwarsa menurut waktu server. Poin telah dikembalikan satu kali ke penyetor.",
        voucher: updatedV.rows[0],
        offer,
      };
    }

    if (!params.confirmUse) {
      return {
        outcome: "preview_valid" as const,
        message: "Voucher aktif dan siap digunakan",
        voucher,
        offer,
      };
    }

    // Confirm use: mark voucher as 'used' and add to merchant_settlement once
    const updV = await client.query(
      `UPDATE voucher
       SET status = 'used', used_at = $2, used_by = $3
       WHERE id = $1
       RETURNING *`,
      [voucher.id, serverNow.toISOString(), params.actorId]
    );

    // Find or create open merchant_settlement for this merchant
    const periodDate = serverNow.toISOString().slice(0, 10);
    let settlementRes = await client.query(
      `SELECT * FROM merchant_settlement
       WHERE merchant_id = $1 AND status = 'open'
       ORDER BY period_end DESC LIMIT 1
       FOR UPDATE`,
      [params.merchantId]
    );

    let settlementId: string;
    if (settlementRes.rowCount === 0) {
      const createdS = await client.query(
        `INSERT INTO merchant_settlement (merchant_id, period_start, period_end, status)
         VALUES ($1, $2::date, ($2::date + interval '30 days')::date, 'open')
         RETURNING *`,
        [params.merchantId, periodDate]
      );
      settlementId = createdS.rows[0].id;
    } else {
      settlementId = settlementRes.rows[0].id;
    }

    await client.query(
      `INSERT INTO settlement_item (voucher_id, settlement_id, amount)
       VALUES ($1, $2, $3)`,
      [voucher.id, settlementId, voucher.reimbursement]
    );

    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action)
       VALUES ($1, 'voucher', $2, 'used')`,
      [params.actorId, voucher.id]
    );

    return {
      outcome: "used" as const,
      message: "Voucher berhasil digunakan dan masuk rekap penggantian merchant",
      used_at: updV.rows[0].used_at,
      settlement_id: settlementId,
      voucher: updV.rows[0],
      offer,
    };
  });
}

export async function payMerchantSettlement(params: {
  actorId: string;
  settlementId: string;
  paymentRef: string;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    if (!hasOperatorRole(profile, "finance")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya bagian keuangan yang dapat menyelesaikan pembayaran penggantian merchant"
      );
    }
    const paymentRef = params.paymentRef.trim();
    if (!paymentRef) {
      throw new DomainError(
        "PAYMENT_REF_REQUIRED",
        "Referensi bukti pembayaran ke merchant wajib diisi"
      );
    }

    const sRes = await client.query(
      `SELECT * FROM merchant_settlement WHERE id = $1 FOR UPDATE`,
      [params.settlementId]
    );
    if (sRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Settlement merchant tidak ditemukan");
    }
    if (sRes.rows[0].status === "paid") {
      return { settlement: sRes.rows[0], idempotentReplay: true };
    }

    const upd = await client.query(
      `UPDATE merchant_settlement
       SET status = 'paid', payment_ref = $2
       WHERE id = $1
       RETURNING *`,
      [params.settlementId, paymentRef]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'merchant_settlement', $2, 'paid', $3)`,
      [params.actorId, params.settlementId, `ref:${paymentRef}`]
    );
    return { settlement: upd.rows[0], idempotentReplay: false };
  });
}

// ============================================================================
// 5. GREEN BADGE UMKM KULINER
// ============================================================================

export async function evaluateGreenBadgeInTx(
  client: DbClient,
  donorId: string
) {
  const donorRes = await client.query(
    `SELECT d.*, o.name AS org_name, o.kind AS org_kind, o.verified_at, o.active
     FROM donor d
     LEFT JOIN organization o ON o.id = d.culinary_org_id
     WHERE d.id = $1`,
    [donorId]
  );
  if (donorRes.rowCount === 0) return null;
  const donor = donorRes.rows[0];
  if (!donor.culinary_org_id) return null; // Green Badge is for UMKM kuliner

  const ruleRes = await client.query(
    `SELECT * FROM badge_rule
     WHERE starts_at <= (now() AT TIME ZONE 'Asia/Jakarta')::date
     ORDER BY starts_at DESC LIMIT 1`
  );
  if (ruleRes.rowCount === 0) {
    return {
      donor_id: donorId,
      org_name: donor.org_name,
      is_verified: Boolean(donor.verified_at) && Boolean(donor.active),
      rule: null,
      progress: null,
      award: null,
    };
  }
  const rule = ruleRes.rows[0];

  const statsRes = await client.query(
    `SELECT
       ((now() AT TIME ZONE 'Asia/Jakarta')::date - ($2::int - 1)) AS window_start,
       (now() AT TIME ZONE 'Asia/Jakarta')::date AS window_end,
       COUNT(DISTINCT (d.created_at AT TIME ZONE 'Asia/Jakarta')::date)::int AS visits,
       COALESCE(SUM(i.accepted_l), 0)::numeric(14,3) AS observed_l
     FROM deposit d
     JOIN inspection i ON i.deposit_id = d.id
     WHERE d.donor_id = $1
       AND d.status = 'credited'
       AND (d.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ((now() AT TIME ZONE 'Asia/Jakarta')::date - ($2::int - 1))`,
    [donorId, Number(rule.window_days)]
  );

  const stats = statsRes.rows[0];
  const visits = Number(stats.visits);
  const observedL = Number(stats.observed_l);
  const minVisits = Number(rule.min_visits);
  const minL = Number(rule.min_l);
  const isVerified = Boolean(donor.verified_at) && Boolean(donor.active);
  const eligible = isVerified && visits >= minVisits && observedL >= minL;

  let award = null;
  if (eligible) {
    const existingRes = await client.query(
      `SELECT * FROM badge_award
       WHERE donor_id = $1 AND rule_id = $2 AND window_end = $3`,
      [donorId, rule.id, stats.window_end]
    );
    if (existingRes.rowCount > 0) {
      const upd = await client.query(
        `UPDATE badge_award
         SET observed_l = $2, visits = $3
         WHERE id = $1
         RETURNING *`,
        [existingRes.rows[0].id, observedL.toFixed(3), visits]
      );
      award = upd.rows[0];
    } else {
      const ins = await client.query(
        `INSERT INTO badge_award (
           donor_id, rule_id, window_start, window_end,
           observed_l, visits, valid_until
         ) VALUES (
           $1, $2, $3, $4, $5, $6, now() + interval '30 days'
         ) RETURNING *`,
        [
          donorId,
          rule.id,
          stats.window_start,
          stats.window_end,
          observedL.toFixed(3),
          visits,
        ]
      );
      award = ins.rows[0];
    }
  } else {
    const latestAward = await client.query(
      `SELECT * FROM badge_award WHERE donor_id = $1 ORDER BY window_end DESC LIMIT 1`,
      [donorId]
    );
    award = latestAward.rows[0] || null;
  }

  return {
    donor_id: donorId,
    org_name: donor.org_name,
    is_verified: isVerified,
    rule: {
      id: rule.id,
      version: rule.version,
      window_days: Number(rule.window_days),
      min_visits: minVisits,
      min_l: minL,
    },
    progress: {
      visits,
      observed_l: observedL,
      summary_text: `${visits} dari ${minVisits} hari setor • ${observedL} dari ${minL} L`,
      eligible,
    },
    award,
  };
}

export async function getCulinaryBadgeProgress(params: {
  actorId: string;
  donorId: string;
}) {
  return withTransaction(async (client) => {
    const { isOwner } = await assertCanDepositForDonor(
      client,
      params.actorId,
      params.donorId
    );
    const evaluation = await evaluateGreenBadgeInTx(client, params.donorId);
    if (!evaluation) {
      throw new DomainError("INVALID_ORG", "Bukan dompet UMKM kuliner");
    }
    return {
      ...evaluation,
      can_publish: isOwner,
    };
  });
}

export async function revokeGreenBadge(params: {
  actorId: string;
  publicCodeOrId: string;
  reason: string;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    if (!hasOperatorRole(profile, "reviewer")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya penelaah (reviewer) yang berwenang mencabut Green Badge"
      );
    }
    const reason = params.reason?.trim();
    if (!reason) {
      throw new DomainError(
        "REASON_REQUIRED",
        "Pencabutan Green Badge wajib menyertakan alasan"
      );
    }

    const badgeRes = await client.query(
      `SELECT * FROM badge_award WHERE id::text = $1 OR public_code::text = $1 FOR UPDATE`,
      [params.publicCodeOrId]
    );
    if (badgeRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Green Badge tidak ditemukan");
    }
    const badge = badgeRes.rows[0];

    const upd = await client.query(
      `UPDATE badge_award SET revoked_at = now(), reason = $2 WHERE id = $1 RETURNING *`,
      [badge.id, reason]
    );
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'badge_award', $2, 'revoked', $3)`,
      [params.actorId, badge.id, reason]
    );
    return upd.rows[0];
  });
}

export async function getPublicBadgeVerification(publicCode: string) {
  const res = await query(
    `SELECT ba.*, br.version AS rule_version, br.window_days, br.min_visits, br.min_l,
            o.name AS org_name
     FROM badge_award ba
     JOIN badge_rule br ON br.id = ba.rule_id
     JOIN donor d ON d.id = ba.donor_id
     JOIN organization o ON o.id = d.culinary_org_id
     WHERE ba.public_code::text = $1`,
    [publicCode]
  );
  if (res.rowCount === 0) {
    return null;
  }
  const b = res.rows[0];
  const now = new Date();
  let status: "active" | "expired" | "revoked" = "active";
  if (b.revoked_at) {
    status = "revoked";
  } else if (now > new Date(b.valid_until)) {
    status = "expired";
  }

  return {
    public_code: b.public_code,
    org_name: b.org_name,
    window_start: b.window_start,
    window_end: b.window_end,
    rule_version: b.rule_version,
    observed_l: Number(b.observed_l),
    visits: Number(b.visits),
    valid_until: b.valid_until,
    status,
    revoked_at: b.revoked_at,
    reason: b.reason,
    disclaimer:
      "Green Badge mengakui partisipasi terverifikasi dalam program pengumpulan minyak jelantah JelantahKu pada periode evaluasi. Badge ini tidak menyatakan seluruh limbah usaha telah dikelola dan bukan sertifikasi lingkungan hidup resmi.",
  };
}

// ============================================================================
// 6. KETERTELUSURAN BATCH, PENERIMAAN FASILITAS, & PERHITUNGAN DAMPAK
// ============================================================================

export async function createShipmentBatch(params: {
  actorId: string;
  batchCode: string;
  processorId: string;
  pathway: "biodiesel" | "bioavtur" | "undetermined";
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    if (!hasOperatorRole(profile, "ops")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya operasional yang dapat membuat batch pengiriman"
      );
    }
    const res = await client.query(
      `INSERT INTO shipment (batch_code, processor_id, pathway, status)
       VALUES ($1, $2, $3, 'draft')
       RETURNING *`,
      [params.batchCode.trim(), params.processorId, params.pathway]
    );
    const shipment = res.rows[0];
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action)
       VALUES ($1, 'shipment', $2, 'created_draft')`,
      [params.actorId, shipment.id]
    );
    return shipment;
  });
}

export async function allocateShipmentItems(params: {
  actorId: string;
  shipmentId: string;
  allocations: { depositId: string; allocatedL: number }[];
  dispatchNow?: boolean;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    if (!hasOperatorRole(profile, "ops")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya operasional yang dapat mengalokasikan setoran ke batch"
      );
    }

    // 1. Lock shipment first
    const shipRes = await client.query(
      `SELECT * FROM shipment WHERE id = $1 FOR UPDATE`,
      [params.shipmentId]
    );
    if (shipRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Batch pengiriman tidak ditemukan");
    }
    const shipment = shipRes.rows[0];
    if (shipment.status !== "draft") {
      throw new DomainError(
        "SHIPMENT_FROZEN",
        "Alokasi batch sudah dibekukan karena batch telah dikirim atau diterima"
      );
    }

    // 2. Sort deposit IDs by UUID order and lock each deposit FOR UPDATE
    const sorted = [...params.allocations].sort((a, b) =>
      a.depositId.localeCompare(b.depositId)
    );

    for (const item of sorted) {
      const allocL = Number(Number(item.allocatedL).toFixed(3));
      if (allocL <= 0) {
        throw new DomainError(
          "INVALID_ALLOCATION",
          "Liter alokasi harus lebih besar dari 0"
        );
      }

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
          "Hanya setoran berstatus dikreditkan (credited) yang dapat dialokasikan ke batch"
        );
      }

      // Sum allocations in other shipments
      const otherAllocRes = await client.query(
        `SELECT COALESCE(SUM(allocated_l), 0) AS other_allocated_l
         FROM shipment_item
         WHERE deposit_id = $1 AND shipment_id <> $2`,
        [item.depositId, params.shipmentId]
      );
      const otherAllocated = Number(otherAllocRes.rows[0].other_allocated_l);
      const maxAvailable = Number(
        (Number(dep.accepted_l) - otherAllocated).toFixed(3)
      );
      if (allocL > maxAvailable + 0.0001) {
        throw new DomainError(
          "ALLOCATION_EXCEEDS_ACCEPTED",
          `Alokasi ${allocL} L melampaui sisa liter diterima setoran (${maxAvailable} L)`
        );
      }

      await client.query(
        `INSERT INTO shipment_item (shipment_id, deposit_id, allocated_l)
         VALUES ($1, $2, $3)
         ON CONFLICT (shipment_id, deposit_id)
         DO UPDATE SET allocated_l = EXCLUDED.allocated_l`,
        [params.shipmentId, item.depositId, allocL.toFixed(3)]
      );
    }

    let updatedShipment = shipment;
    if (params.dispatchNow) {
      const itemCount = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM shipment_item WHERE shipment_id = $1`,
        [params.shipmentId]
      );
      if (Number(itemCount.rows[0].cnt) === 0) {
        throw new DomainError(
          "EMPTY_SHIPMENT",
          "Batch tidak dapat dikirim tanpa alokasi setoran"
        );
      }
      const upd = await client.query(
        `UPDATE shipment SET status = 'sent', dispatched_at = now() WHERE id = $1 RETURNING *`,
        [params.shipmentId]
      );
      updatedShipment = upd.rows[0];
      await client.query(
        `INSERT INTO audit_event (actor_id, entity_type, entity_id, action)
         VALUES ($1, 'shipment', $2, 'sent')`,
        [params.actorId, params.shipmentId]
      );
    }

    const itemsRes = await client.query(
      `SELECT * FROM shipment_item WHERE shipment_id = $1 ORDER BY deposit_id ASC`,
      [params.shipmentId]
    );

    return {
      shipment: updatedShipment,
      items: itemsRes.rows,
    };
  });
}

export async function receiveShipmentBatch(params: {
  actorId: string;
  shipmentId: string;
  acceptedL: number;
  rejectedL: number;
  pathway?: "biodiesel" | "bioavtur" | "undetermined";
  differenceNote?: string;
  evidenceKey: string;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);

    const shipRes = await client.query(
      `SELECT * FROM shipment WHERE id = $1 FOR UPDATE`,
      [params.shipmentId]
    );
    if (shipRes.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Batch pengiriman tidak ditemukan");
    }
    const shipment = shipRes.rows[0];

    const isFacilityMember = profile.memberships.some(
      (m) =>
        m.org_id === shipment.processor_id &&
        m.org_kind === "processor" &&
        m.org_active
    );
    if (!isFacilityMember) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya petugas fasilitas penerima batch ini yang dapat mengonfirmasi penerimaan"
      );
    }
    if (shipment.status !== "sent") {
      throw new DomainError(
        "INVALID_SHIPMENT_STATE",
        `Hanya batch yang sudah dikirim (sent) yang dapat diterima (status saat ini: ${shipment.status})`
      );
    }

    const evidenceKey = params.evidenceKey?.trim();
    if (!evidenceKey) {
      throw new DomainError(
        "EVIDENCE_REQUIRED",
        "Penerimaan fasilitas wajib melampirkan kunci bukti penerimaan (evidence_key)"
      );
    }

    const itemsRes = await client.query(
      `SELECT * FROM shipment_item WHERE shipment_id = $1 ORDER BY deposit_id ASC`,
      [params.shipmentId]
    );
    const totalSentL = Number(
      itemsRes.rows
        .reduce((acc, r) => acc + Number(r.allocated_l), 0)
        .toFixed(3)
    );

    const acceptedL = Number(Number(params.acceptedL).toFixed(3));
    const rejectedL = Number(Number(params.rejectedL).toFixed(3));
    if (acceptedL < 0 || rejectedL < 0) {
      throw new DomainError("INVALID_VOLUME", "Volume penerimaan tidak valid");
    }
    if (acceptedL + rejectedL > totalSentL + 0.0001) {
      throw new DomainError(
        "RECEIPT_EXCEEDS_SENT",
        `Total diterima + ditolak (${(acceptedL + rejectedL).toFixed(3)} L) melebihi volume dikirim (${totalSentL.toFixed(3)} L)`
      );
    }

    const hasDifference =
      rejectedL > 0 || Math.abs(acceptedL - totalSentL) > 0.0001;
    const diffNote = params.differenceNote?.trim() || null;
    if (hasDifference && !diffNote) {
      throw new DomainError(
        "DIFFERENCE_NOTE_REQUIRED",
        "Wajib mengisi alasan selisih antara volume dikirim dan volume diterima fasilitas"
      );
    }

    const nextPathway = params.pathway || shipment.pathway;

    const receiptRes = await client.query(
      `INSERT INTO facility_receipt (
        shipment_id, accepted_l, rejected_l, difference_note,
        received_by, received_at, evidence_key
      ) VALUES ($1, $2, $3, $4, $5, now(), $6)
      RETURNING *`,
      [
        params.shipmentId,
        acceptedL.toFixed(3),
        rejectedL.toFixed(3),
        diffNote,
        params.actorId,
        evidenceKey,
      ]
    );
    const receipt = receiptRes.rows[0];

    const updShip = await client.query(
      `UPDATE shipment SET status = 'received', pathway = $2 WHERE id = $1 RETURNING *`,
      [params.shipmentId, nextPathway]
    );

    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'shipment', $2, 'received', $3)`,
      [
        params.actorId,
        params.shipmentId,
        diffNote || `accepted:${acceptedL.toFixed(3)}L`,
      ]
    );

    await client.query(
      `INSERT INTO outbox (event_type, entity_id, event_key, payload)
       VALUES ('shipment.received', $1, $2, $3)`,
      [
        params.shipmentId,
        `receipt:${params.shipmentId}`,
        JSON.stringify({
          shipment_id: params.shipmentId,
          accepted_l: acceptedL,
          pathway: nextPathway,
        }),
      ]
    );

    // Compute proportional downstream attribution and carbon impact inside the transaction
    const attributionResult = await computeCarbonImpactForShipmentInTx(
      client,
      params.shipmentId
    );

    return {
      shipment: updShip.rows[0],
      receipt,
      total_sent_l: totalSentL,
      attribution: attributionResult.attributions,
      carbon_status: attributionResult.status,
    };
  });
}

/**
 * Computes water impact for a single credited deposit in an active transaction.
 */
export async function computeWaterImpactInTx(
  client: DbClient,
  depositId: string
) {
  const depRes = await client.query(
    `SELECT d.*, i.accepted_l, (d.created_at AT TIME ZONE 'Asia/Jakarta')::date AS event_date
     FROM deposit d
     JOIN inspection i ON i.deposit_id = d.id
     WHERE d.id = $1 AND d.status = 'credited'`,
    [depositId]
  );
  if (depRes.rowCount === 0) return { status: "not_credited" as const };
  const dep = depRes.rows[0];

  const methodRes = await client.query(
    `SELECT * FROM impact_method
     WHERE metric = 'water'
       AND pathway = 'all'
       AND valid_from <= $1
       AND (valid_to IS NULL OR valid_to >= $1)
     ORDER BY valid_from DESC, version DESC
     LIMIT 1`,
    [dep.event_date]
  );

  // Supersede existing active water record if any
  await client.query(
    `UPDATE impact_record
     SET superseded_at = now()
     WHERE deposit_id = $1 AND shipment_id IS NULL AND superseded_at IS NULL`,
    [depositId]
  );

  if (methodRes.rowCount === 0) {
    return {
      status: "waiting_verified_method" as const,
      label: "Menunggu metode terverifikasi",
    };
  }

  const method = methodRes.rows[0];
  const baseL = Number(dep.accepted_l);
  const factor = Number(method.factor);
  const result = Number((baseL * factor).toFixed(8));

  const recRes = await client.query(
    `INSERT INTO impact_record (deposit_id, shipment_id, method_id, base_l, result)
     VALUES ($1, NULL, $2, $3, $4)
     RETURNING *`,
    [depositId, method.id, baseL.toFixed(8), result.toFixed(8)]
  );

  return {
    status: "computed" as const,
    record: recRes.rows[0],
    method,
  };
}

/**
 * Computes proportional downstream attribution and carbon impact for a received shipment.
 * PRD rule: "Pilih versi metode yang disetujui untuk tanggal kejadian dan jalur.
 * Alokasikan selisih pembulatan ke item terakhir agar total atribusi sama dengan volume diterima.
 * Ganti hasil aktif dan isikan waktu hasil lama digantikan dalam satu transaksi."
 */
export async function computeCarbonImpactForShipmentInTx(
  client: DbClient,
  shipmentId: string
) {
  const shipRes = await client.query(
    `SELECT s.*, fr.accepted_l, fr.rejected_l,
            (fr.received_at AT TIME ZONE 'Asia/Jakarta')::date AS event_date
     FROM shipment s
     LEFT JOIN facility_receipt fr ON fr.shipment_id = s.id
     WHERE s.id = $1`,
    [shipmentId]
  );
  if (shipRes.rowCount === 0) {
    throw new DomainError("NOT_FOUND", "Batch tidak ditemukan");
  }
  const ship = shipRes.rows[0];

  const itemsRes = await client.query(
    `SELECT * FROM shipment_item WHERE shipment_id = $1 ORDER BY deposit_id ASC`,
    [shipmentId]
  );
  const items = itemsRes.rows;

  if (ship.status !== "received" || ship.accepted_l === null) {
    return {
      status: "waiting_facility_confirmation" as const,
      label: "Menunggu konfirmasi fasilitas",
      attributions: [],
    };
  }

  const totalSentL = items.reduce((acc, r) => acc + Number(r.allocated_l), 0);
  const totalAcceptedL = Number(ship.accepted_l);

  // Proportional attribution with rounding remainder allocated to the last item
  let accumulatedL = 0;
  const attributions: {
    deposit_id: string;
    allocated_l: number;
    attributed_l: number;
    carbon_kg_co2e: number | null;
  }[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const allocL = Number(item.allocated_l);
    let attrL: number;
    if (totalSentL <= 0) {
      attrL = 0;
    } else if (i < items.length - 1) {
      attrL = Number(((allocL / totalSentL) * totalAcceptedL).toFixed(3));
      accumulatedL = Number((accumulatedL + attrL).toFixed(3));
    } else {
      attrL = Number((totalAcceptedL - accumulatedL).toFixed(3));
    }
    attributions.push({
      deposit_id: item.deposit_id,
      allocated_l: allocL,
      attributed_l: attrL,
      carbon_kg_co2e: null,
    });
  }

  // Supersede previous active carbon records for this shipment
  await client.query(
    `UPDATE impact_record
     SET superseded_at = now()
     WHERE shipment_id = $1 AND superseded_at IS NULL`,
    [shipmentId]
  );

  if (ship.pathway === "undetermined") {
    return {
      status: "waiting_facility_confirmation" as const,
      label: "Menunggu konfirmasi fasilitas",
      attributions,
    };
  }

  const methodRes = await client.query(
    `SELECT * FROM impact_method
     WHERE metric = 'carbon'
       AND pathway = $1
       AND valid_from <= $2
       AND (valid_to IS NULL OR valid_to >= $2)
     ORDER BY valid_from DESC, version DESC
     LIMIT 1`,
    [ship.pathway, ship.event_date]
  );

  if (methodRes.rowCount === 0) {
    return {
      status: "waiting_verified_method" as const,
      label: "Menunggu metode terverifikasi",
      attributions,
    };
  }

  const method = methodRes.rows[0];
  const factor = Number(method.factor);

  for (const attr of attributions) {
    const result = Number((attr.attributed_l * factor).toFixed(8));
    attr.carbon_kg_co2e = result;
    await client.query(
      `INSERT INTO impact_record (deposit_id, shipment_id, method_id, base_l, result)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        attr.deposit_id,
        shipmentId,
        method.id,
        attr.attributed_l.toFixed(8),
        result.toFixed(8),
      ]
    );
  }

  return {
    status: "computed" as const,
    label: `Metode ${method.version} (${method.unit})`,
    method,
    attributions,
  };
}

/**
 * Approves a new impact method version and atomically updates active impact records.
 * Supports deriving per-liter factor from gCO2e/MJ if provided:
 * (comparator_intensity_g_mj - actual_intensity_g_mj) * mj_per_l_uco / 1000.
 */
export async function registerAndApproveImpactMethod(params: {
  actorId: string;
  metric: "water" | "carbon";
  pathway: "all" | "biodiesel" | "bioavtur";
  version: string;
  factor?: number;
  deriveFromLifecycle?: {
    comparatorGCo2ePerMj: number;
    actualGCo2ePerMj: number;
    mjFuelPerLiterUco: number;
  };
  scopeNote: string;
  source: string;
  validFrom: string;
  validTo?: string | null;
}) {
  return withTransaction(async (client) => {
    const profile = await getActorProfile(params.actorId, client);
    if (!hasOperatorRole(profile, "reviewer")) {
      throw new DomainError(
        "FORBIDDEN",
        "Hanya penelaah (reviewer) yang dapat menandatangani dan menyetujui faktor dampak"
      );
    }

    let factorValue = params.factor;
    if (params.deriveFromLifecycle) {
      const { comparatorGCo2ePerMj, actualGCo2ePerMj, mjFuelPerLiterUco } =
        params.deriveFromLifecycle;
      factorValue =
        ((comparatorGCo2ePerMj - actualGCo2ePerMj) * mjFuelPerLiterUco) / 1000;
    }
    if (factorValue === undefined || Number.isNaN(factorValue)) {
      throw new DomainError("INVALID_FACTOR", "Faktor dampak wajib diisi");
    }

    const unit =
      params.metric === "water" ? "L_water/L_UCO" : "kgCO2e/L_UCO";

    const ins = await client.query(
      `INSERT INTO impact_method (
        metric, pathway, version, factor, unit, scope_note, source,
        valid_from, valid_to, approved_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        params.metric,
        params.pathway,
        params.version.trim(),
        Number(factorValue).toFixed(6),
        unit,
        params.scopeNote.trim(),
        params.source.trim(),
        params.validFrom,
        params.validTo || null,
        params.actorId,
      ]
    );
    const method = ins.rows[0];

    // Atomically recompute active records affected by this metric/pathway
    if (params.metric === "water") {
      const deps = await client.query(
        `SELECT id FROM deposit WHERE status = 'credited'`
      );
      for (const d of deps.rows) {
        await computeWaterImpactInTx(client, d.id);
      }
    } else {
      const ships = await client.query(
        `SELECT id FROM shipment WHERE status = 'received' AND pathway = $1`,
        [params.pathway]
      );
      for (const s of ships.rows) {
        await computeCarbonImpactForShipmentInTx(client, s.id);
      }
    }

    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'impact_method', $2, 'approved', $3)`,
      [params.actorId, method.id, `${params.metric}:${params.pathway}:${params.version}`]
    );

    return method;
  });
}

// ============================================================================
// 7. OUTBOX WORKER & DASHBOARD METRICS / PILOT READINESS
// ============================================================================

export async function processPendingOutbox() {
  // Jalur cepat: tidak membuka transaksi bila tidak ada pekerjaan tertunda.
  const pending = await query(
    `SELECT (EXISTS(SELECT 1 FROM outbox WHERE done_at IS NULL)
          OR EXISTS(SELECT 1 FROM voucher WHERE status = 'issued' AND expires_at <= now())) AS has_work`
  );
  if (!pending.rows[0].has_work) return { processedCount: 0, expiredVouchers: 0 };

  return withTransaction(async (client) => {
    const res = await client.query(
      `SELECT * FROM outbox
       WHERE done_at IS NULL
       ORDER BY created_at ASC
       LIMIT 50
       FOR UPDATE`
    );

    let processedCount = 0;
    for (const ev of res.rows) {
      await client.query(
        `UPDATE outbox SET attempts = attempts + 1 WHERE id = $1`,
        [ev.id]
      );

      if (ev.event_type === "deposit.credited") {
        await computeWaterImpactInTx(client, ev.entity_id);
        const dRes = await client.query(
          `SELECT donor_id FROM deposit WHERE id = $1`,
          [ev.entity_id]
        );
        if (dRes.rowCount > 0) {
          await evaluateGreenBadgeInTx(client, dRes.rows[0].donor_id);
        }
      } else if (ev.event_type === "shipment.received") {
        await computeCarbonImpactForShipmentInTx(client, ev.entity_id);
      }

      await client.query(`UPDATE outbox SET done_at = now() WHERE id = $1`, [
        ev.id,
      ]);
      processedCount++;
    }

    // Also expire any overdue vouchers
    const expiredRes = await client.query(
      `SELECT * FROM voucher
       WHERE status = 'issued' AND expires_at <= now()
       FOR UPDATE`
    );
    for (const v of expiredRes.rows) {
      const offerRes = await client.query(
        `SELECT * FROM offer WHERE id = $1 FOR UPDATE`,
        [v.offer_id]
      );
      await expireSingleVoucherInTx(
        client,
        v,
        offerRes.rows[0],
        new Date(),
        null
      );
    }

    return { processedCount, expiredVouchers: expiredRes.rowCount };
  });
}

// Satu query agregat (bukan 15 query berurutan) agar dashboard ringan.
export async function getPilotMetricsAndDashboard() {
  const { rows } = await query(
    `WITH first_donors AS (
       SELECT donor_id, MIN(created_at) AS first_at
       FROM deposit WHERE status = 'credited' GROUP BY donor_id
     ),
     returning_donors AS (
       SELECT DISTINCT f.donor_id
       FROM first_donors f
       JOIN deposit d ON d.donor_id = f.donor_id AND d.status = 'credited'
        AND d.created_at > f.first_at AND d.created_at <= f.first_at + interval '30 days'
     )
     SELECT
       (SELECT COALESCE(SUM(i.accepted_l),0) FROM deposit d JOIN inspection i ON i.deposit_id=d.id WHERE d.status='credited') AS credited_l,
       (SELECT COUNT(*) FROM deposit WHERE status='credited') AS credited_visits,
       (SELECT COALESCE(SUM(si.allocated_l),0) FROM shipment_item si JOIN shipment s ON s.id=si.shipment_id WHERE s.status IN ('sent','received')) AS sent_l,
       (SELECT COALESCE(SUM(accepted_l),0) FROM facility_receipt) AS fac_accepted_l,
       (SELECT COALESCE(SUM(rejected_l),0) FROM facility_receipt) AS fac_rejected_l,
       (SELECT COUNT(*) FROM impact_method WHERE metric='water') AS water_methods,
       (SELECT COALESCE(SUM(ir.result),0) FROM impact_record ir WHERE ir.shipment_id IS NULL AND ir.superseded_at IS NULL) AS water_l,
       (SELECT MAX(im.version) FROM impact_record ir JOIN impact_method im ON im.id=ir.method_id WHERE ir.shipment_id IS NULL AND ir.superseded_at IS NULL) AS water_version,
       (SELECT COUNT(*) FROM impact_record WHERE shipment_id IS NOT NULL AND superseded_at IS NULL) AS carbon_records,
       (SELECT COALESCE(SUM(result),0) FROM impact_record WHERE shipment_id IS NOT NULL AND superseded_at IS NULL) AS carbon_kg,
       (SELECT MAX(im.version) FROM impact_record ir JOIN impact_method im ON im.id=ir.method_id WHERE ir.shipment_id IS NOT NULL AND ir.superseded_at IS NULL) AS carbon_version,
       (SELECT COUNT(*) FROM shipment WHERE status='received' AND pathway='undetermined') AS undetermined_received,
       (SELECT COUNT(*) FROM first_donors) AS first_donors,
       (SELECT COUNT(*) FROM returning_donors) AS returning_donors,
       (SELECT COALESCE(SUM(points_delta) FILTER (WHERE kind='earn'),0) FROM wallet_entry) AS points_issued,
       (SELECT COALESCE(SUM(points_delta),0) FROM wallet_entry) AS points_circulating,
       (SELECT COALESCE(SUM(cash_delta) FILTER (WHERE kind='earn'),0) FROM wallet_entry) AS donor_cash_idr,
       (SELECT COUNT(*) FROM voucher WHERE status='issued') AS v_active,
       (SELECT COUNT(*) FROM voucher WHERE status='used') AS v_used,
       (SELECT COUNT(*) FROM voucher WHERE status='expired') AS v_expired,
       (SELECT COALESCE(SUM(points_cost),0) FROM voucher WHERE status='used') AS v_used_points,
       (SELECT COALESCE(SUM(points_cost),0) FROM voucher WHERE status='expired') AS v_refunded_points,
       (SELECT COALESCE(SUM(reimbursement),0) FROM voucher WHERE status='used') AS merchant_idr,
       (SELECT COUNT(*) FROM wallet_balance WHERE available_idr<0 OR held_idr<0 OR available_points<0) AS negative_wallets,
       (SELECT COUNT(*) FROM outbox WHERE done_at IS NULL) AS pending_outbox`
  );
  const r = rows[0];
  const n = (k: string) => Number(r[k] ?? 0);

  const creditedL = n("credited_l");
  const visits = n("credited_visits");
  const sentL = n("sent_l");
  const facAccL = n("fac_accepted_l");
  const firstDonors = n("first_donors");
  const pointsIssued = n("points_issued");

  // Asumsi ekonomi pilot (ilustratif, bukan harga pasar): jual Rp8.500/L, biaya kumpul+cair Rp1.200/L.
  const revenue = Math.round(facAccL * 8500);
  const opsCost = Math.round(facAccL * 1200);
  const donorCash = n("donor_cash_idr");
  const merchantIdr = n("merchant_idr");
  const margin = facAccL > 0 ? Math.round((revenue - donorCash - merchantIdr - opsCost) / facAccL) : 0;
  const pct = (a: number, b: number) => (b > 0 ? Number(((a / b) * 100).toFixed(1)) : 0);

  const waterReady = n("water_methods") > 0;
  const carbonWaitingFacility = facAccL === 0 || n("undetermined_received") > 0;

  return {
    updated_at: new Date().toISOString(),
    collected: {
      total_credited_l: creditedL,
      credited_visits: visits,
      avg_liters_per_visit: visits > 0 ? Number((creditedL / visits).toFixed(2)) : 0,
    },
    facility: {
      total_sent_l: sentL,
      total_accepted_l: facAccL,
      total_rejected_l: n("fac_rejected_l"),
      difference_l: Number((sentL - facAccL).toFixed(3)),
    },
    impact: {
      water: waterReady
        ? {
            status: "ready" as const,
            label: `Estimasi (${r.water_version || "WATER-PADANG-2026.1"}) â€” air bersih tidak diukur langsung`,
            value_l: n("water_l"),
          }
        : { status: "waiting_method" as const, label: "Menunggu metode terverifikasi", value_l: null },
      carbon: carbonWaitingFacility
        ? { status: "waiting_facility" as const, label: "Menunggu konfirmasi fasilitas", value_kg_co2e: null }
        : n("carbon_records") === 0
          ? { status: "waiting_method" as const, label: "Menunggu metode terverifikasi", value_kg_co2e: null }
          : {
              status: "ready" as const,
              label: `Estimasi LCA (${r.carbon_version})`,
              value_kg_co2e: Number(n("carbon_kg").toFixed(2)),
            },
    },
    retention_30d: {
      total_first_donors: firstDonors,
      returning_within_30d: n("returning_donors"),
      rate_percent: pct(n("returning_donors"), firstDonors),
    },
    points_and_vouchers: {
      points_issued: pointsIssued,
      points_in_circulation: n("points_circulating"),
      used_voucher_points: n("v_used_points"),
      refunded_voucher_points: n("v_refunded_points"),
      turnover_percent: pct(n("v_used_points"), pointsIssued),
      active_vouchers: n("v_active"),
      used_vouchers: n("v_used"),
      expired_vouchers: n("v_expired"),
    },
    unit_economics: {
      batch_revenue_idr: revenue,
      donor_cash_obligation_idr: donorCash,
      merchant_reimbursement_idr: merchantIdr,
      collection_and_payout_cost_idr: opsCost,
      contribution_margin_per_l_idr: margin,
    },
    integrity: {
      negative_wallets: n("negative_wallets"),
      pending_outbox_count: n("pending_outbox"),
      healthy: n("negative_wallets") === 0,
    },
  };
}
