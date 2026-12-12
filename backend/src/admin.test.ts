import { beforeAll, describe, expect, it } from "vitest";
import { authenticateWithPassword } from "./lib/auth";
import { createRatePlan, createZone } from "./lib/crud";
import { query, resetDatabase } from "./lib/db";
import { getActorProfile, requestPayout } from "./lib/domain";
import { seedDummyData } from "./lib/seed";
import { getSetting, setSetting } from "./lib/settings";
import { withTransaction } from "./lib/db";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_jelantahku_v2_super_secure_2026";

async function actorIdOf(email: string) {
  const res = await authenticateWithPassword({ email, password: "Password123!" });
  return res.accountId;
}

describe("Pengaturan bisnis berversi", () => {
  let adminId: string;
  let sitiId: string;
  let sitiDonorId: string;

  beforeAll(async () => {
    await resetDatabase();
    await seedDummyData();
    adminId = await actorIdOf("admin@jelantahku.id");
    sitiId = await actorIdOf("siti@jelantahku.id");
    sitiDonorId = (await getActorProfile(sitiId)).personal_donor_id!;
  });

  it("nilai awal penarikan minimal Rp20.000 dan harga pabrik Rp10.000/L", async () => {
    expect(await getSetting("min_payout_idr")).toBe(20000);
    expect(await getSetting("factory_price_per_l")).toBe(10000);
  });

  it("penarikan di bawah minimum ditolak tanpa menahan saldo; tepat minimum diterima", async () => {
    await withTransaction((c) => setSetting(c, adminId, "min_payout_idr", 30000));
    expect(await getSetting("min_payout_idr")).toBe(30000);

    const heldBefore = await query<{ held_idr: string }>(
      `SELECT held_idr FROM wallet_balance WHERE donor_id = $1`,
      [sitiDonorId]
    );
    await expect(
      requestPayout({
        actorId: sitiId,
        donorId: sitiDonorId,
        amount: 29999,
        destination: "BCA 1234567890",
        requestKey: crypto.randomUUID(),
      })
    ).rejects.toMatchObject({ code: "BELOW_MIN_PAYOUT" });
    const heldAfter = await query<{ held_idr: string }>(
      `SELECT held_idr FROM wallet_balance WHERE donor_id = $1`,
      [sitiDonorId]
    );
    expect(Number(heldAfter.rows[0]?.held_idr ?? 0)).toBe(
      Number(heldBefore.rows[0]?.held_idr ?? 0)
    );

    const ok = await requestPayout({
      actorId: sitiId,
      donorId: sitiDonorId,
      amount: 30000,
      destination: "BCA 1234567890",
      requestKey: crypto.randomUUID(),
    });
    expect(Number(ok.payout.amount)).toBe(30000);
  });

  it("harga baru tidak mengubah setoran yang sudah dipesan", async () => {
    const dep = await query<{ id: string; zone_id: string; cash_per_l: string }>(
      `SELECT d.id, s.zone_id, d.cash_per_l
       FROM deposit d JOIN collection_slot s ON s.id = d.slot_id
       ORDER BY d.created_at LIMIT 1`
    );
    const before = dep.rows[0];
    await createRatePlan({
      actorId: adminId,
      zoneId: before.zone_id,
      startsAt: new Date().toISOString(),
      cashPerL: Number(before.cash_per_l) + 1500,
      pointsPerL: 20,
      minL: 1,
    });
    const after = await query<{ cash_per_l: string }>(
      `SELECT cash_per_l FROM deposit WHERE id = $1`,
      [before.id]
    );
    expect(Number(after.rows[0].cash_per_l)).toBe(Number(before.cash_per_l));
  });

  it("titik pengumpulan menyimpan alamat", async () => {
    const zone = await createZone({
      actorId: adminId,
      name: "Titik Uji Sudirman",
      address: "Jl. Sudirman 1",
    });
    expect(zone.address).toBe("Jl. Sudirman 1");
  });
});
