import { DbClient, withTransaction } from "./db";
import { DomainError } from "./domain";
import { requireFacilityOrAdmin } from "./roles";

export interface TankInput {
  name: string;
  address: string | null;
  capacityL: number;
  storedL: number;
  active: boolean;
  /** Hanya dipakai Admin untuk memilih fasilitas; fasilitas selalu memakai organisasinya sendiri. */
  processorId?: string;
}

function validate(t: TankInput) {
  if (t.name.trim().length < 2) throw new DomainError("VALIDATION", "Nama tanki minimal 2 huruf");
  if (!Number.isFinite(t.capacityL) || t.capacityL <= 0) {
    throw new DomainError("VALIDATION", "Kapasitas tanki harus lebih dari 0 liter");
  }
  if (!Number.isFinite(t.storedL) || t.storedL < 0) {
    throw new DomainError("VALIDATION", "Isi tanki tidak boleh negatif");
  }
  if (t.storedL > t.capacityL) {
    throw new DomainError("VALIDATION", "Isi tanki melebihi kapasitasnya");
  }
}

async function resolveProcessor(client: DbClient, actorId: string, requested?: string) {
  const { processorId, admin } = await requireFacilityOrAdmin(client, actorId);
  if (processorId && !admin) return processorId;
  const target = requested || processorId;
  if (!target) throw new DomainError("VALIDATION", "Pilih fasilitas pemilik tanki");
  const org = await client.query(
    `SELECT id FROM organization WHERE id = $1 AND kind = 'processor'`,
    [target]
  );
  if (org.rowCount === 0) throw new DomainError("NOT_FOUND", "Fasilitas tidak ditemukan");
  return target;
}

/** Ambil tanki dan pastikan aktor berhak mengubahnya. */
async function lockOwnTank(client: DbClient, actorId: string, tankId: string) {
  const { processorId, admin } = await requireFacilityOrAdmin(client, actorId);
  const r = await client.query(`SELECT * FROM facility_tank WHERE id = $1 FOR UPDATE`, [tankId]);
  const tank = r.rows[0];
  if (!tank || (!admin && tank.processor_id !== processorId)) {
    throw new DomainError("NOT_FOUND", "Tanki tidak ditemukan");
  }
  return tank;
}

export async function listTanks(actorId: string) {
  return withTransaction(async (client) => {
    const { processorId, admin } = await requireFacilityOrAdmin(client, actorId);
    const tanks = await client.query(
      `SELECT t.*, o.name AS processor_name
       FROM facility_tank t
       JOIN organization o ON o.id = t.processor_id
       WHERE ($1::boolean OR t.processor_id = $2)
       ORDER BY o.name ASC, t.active DESC, t.name ASC`,
      [admin, processorId]
    );
    const processors = admin
      ? (await client.query(`SELECT id, name FROM organization WHERE kind = 'processor' AND active = true ORDER BY name`)).rows
      : [];
    return { tanks: tanks.rows, processors, canPickProcessor: admin && !processorId };
  });
}

export async function createTank(actorId: string, t: TankInput) {
  return withTransaction(async (client) => {
    const processorId = await resolveProcessor(client, actorId, t.processorId);
    validate(t);
    const r = await client.query(
      `INSERT INTO facility_tank (processor_id, name, address, capacity_l, stored_l, active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [processorId, t.name.trim(), t.address?.trim() || null, t.capacityL, t.storedL, t.active, actorId]
    );
    return r.rows[0];
  });
}

export async function updateTank(actorId: string, tankId: string, t: TankInput) {
  return withTransaction(async (client) => {
    await lockOwnTank(client, actorId, tankId);
    validate(t);
    const r = await client.query(
      `UPDATE facility_tank
       SET name = $2, address = $3, capacity_l = $4, stored_l = $5, active = $6, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [tankId, t.name.trim(), t.address?.trim() || null, t.capacityL, t.storedL, t.active]
    );
    return r.rows[0];
  });
}

export async function deleteTank(actorId: string, tankId: string) {
  return withTransaction(async (client) => {
    await lockOwnTank(client, actorId, tankId);
    await client.query(`DELETE FROM facility_tank WHERE id = $1`, [tankId]);
  });
}
