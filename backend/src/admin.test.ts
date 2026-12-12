import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { authenticateWithPassword } from "./lib/auth";
import { createRatePlan, createZone } from "./lib/crud";
import { query, resetDatabase } from "./lib/db";
import { getActorProfile, requestPayout } from "./lib/domain";
import { seedDummyData } from "./lib/seed";
import { getBusinessSettings, getSetting, setSetting } from "./lib/settings";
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

  it("titik baru tanpa tarif tetap muncul di pengaturan harga", async () => {
    const zone = await createZone({ actorId: adminId, name: "Titik Tanpa Tarif" });
    const s = await getBusinessSettings();
    const row = s.rates.find((r) => r.zoneId === zone.id);
    expect(row).toBeDefined();
    expect(row!.cashPerL).toBeNull();
  });

  it("dua aturan badge di hari yang sama memakai yang terakhir disimpan", async () => {
    const today = `(now() AT TIME ZONE 'Asia/Jakarta')::date`;
    await query(`INSERT INTO badge_rule (version, window_days, min_visits, min_l, starts_at)
                 VALUES ('BADGE-99990101000001', 90, 3, 30, ${today})`);
    await query(`INSERT INTO badge_rule (version, window_days, min_visits, min_l, starts_at)
                 VALUES ('BADGE-99990101000002', 90, 3, 40, ${today})`);
    const s = await getBusinessSettings();
    expect(s.badgeRule?.version).toBe("BADGE-99990101000002");
    expect(s.badgeRule?.minL).toBe(40);
  });
});

describe("Endpoint Admin /api/admin/*", () => {
  const app = createApp();
  let adminToken: string;
  let sitiToken: string;

  async function login(email: string, password = "Password123!") {
    return request(app).post("/api/auth/login").send({ email, password });
  }
  const asAdmin = (r: request.Test) => r.set("Authorization", `Bearer ${adminToken}`);

  beforeAll(async () => {
    await resetDatabase();
    await seedDummyData();
    adminToken = (await login("admin@jelantahku.id")).body.token;
    sitiToken = (await login("siti@jelantahku.id")).body.token;
  });

  it("menolak semua endpoint admin untuk rumah tangga", async () => {
    const calls: [string, string][] = [
      ["get", "/api/admin/settings"],
      ["put", "/api/admin/settings"],
      ["get", "/api/admin/deposits"],
      ["get", "/api/admin/vouchers"],
      ["post", "/api/admin/partners"],
      ["post", "/api/admin/staff"],
      ["get", "/api/admin/users"],
      ["patch", "/api/admin/users/00000000-0000-0000-0000-000000000000"],
      ["get", "/api/admin/audit"],
      ["get", "/api/admin/margin"],
    ];
    for (const [method, path] of calls) {
      const res = await (request(app) as any)[method](path)
        .set("Authorization", `Bearer ${sitiToken}`)
        .send({});
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(403);
    }
  });

  it("mengubah penarikan minimal lewat pengaturan", async () => {
    const put = await asAdmin(request(app).put("/api/admin/settings")).send({ minPayoutIdr: 25000 });
    expect(put.status).toBe(200);
    const get = await asAdmin(request(app).get("/api/admin/settings"));
    expect(get.body.minPayoutIdr).toBe(25000);
    expect(get.body.rates.length).toBeGreaterThan(0);
  });

  it("membuat akun kurir yang bisa login sebagai kurir", async () => {
    const res = await asAdmin(request(app).post("/api/admin/staff")).send({
      displayName: "Kurir Baru",
      email: "kurir.baru@jelantahku.id",
      password: "KurirBaru123!",
      role: "courier",
    });
    expect(res.status).toBe(201);
    const l = await login("kurir.baru@jelantahku.id", "KurirBaru123!");
    expect(l.status).toBe(200);
    const dash = await request(app)
      .get("/api/usage-dashboard")
      .set("Authorization", `Bearer ${l.body.token}`);
    expect(dash.body.activeRole.key).toBe("courier");
  });

  it("menonaktifkan akun memblokir login; admin tidak bisa menonaktifkan diri sendiri", async () => {
    const users = await asAdmin(request(app).get("/api/admin/users?q=kurir.baru"));
    const target = users.body.users.find((u: any) => u.email === "kurir.baru@jelantahku.id");
    expect(target.roles).toContain("courier");
    const off = await asAdmin(request(app).patch(`/api/admin/users/${target.id}`)).send({ disabled: true });
    expect(off.status).toBe(200);
    const l = await login("kurir.baru@jelantahku.id", "KurirBaru123!");
    expect(l.body.code).toBe("ACCOUNT_DISABLED");

    const me = await asAdmin(request(app).get("/api/auth/me"));
    const self = await asAdmin(request(app).patch(`/api/admin/users/${me.body.actor.id}`)).send({ disabled: true });
    expect(self.body.code).toBe("CANNOT_DISABLE_SELF");
  });

  it("menambah mitra reward dan menampilkan data voucher", async () => {
    const p = await asAdmin(request(app).post("/api/admin/partners")).send({ name: "Warung Mitra Uji" });
    expect(p.status).toBe(201);
    const v = await asAdmin(request(app).get("/api/admin/vouchers"));
    expect(v.body.partners.some((x: any) => x.name === "Warung Mitra Uji")).toBe(true);
    expect(Array.isArray(v.body.offers)).toBe(true);
  });

  it("antrean penarikan hanya berisi yang menunggu, tanpa batas 30 terbaru", async () => {
    const sitiId = await actorIdOf("siti@jelantahku.id");
    const donorId = (await getActorProfile(sitiId)).personal_donor_id!;
    const p = await requestPayout({
      actorId: sitiId, donorId, amount: 30000,
      destination: "BCA 1234567890", requestKey: crypto.randomUUID(),
    });
    const res = await asAdmin(request(app).get("/api/admin/payouts"));
    expect(res.status).toBe(200);
    expect(res.body.payouts.some((x: any) => x.id === p.payout.id)).toBe(true);
    expect(res.body.payouts.every((x: any) => ["held", "processing", "review"].includes(x.status))).toBe(true);
    expect(res.body.payouts[0].donor_name).toBeTruthy();
  });

  it("simulasi margin, daftar setoran, dan log audit", async () => {
    const m = await asAdmin(request(app).get("/api/admin/margin"));
    expect(Number.isFinite(m.body.grossMarginIdr)).toBe(true);
    expect(m.body.factoryPricePerL).toBe(10000);
    const d = await asAdmin(request(app).get("/api/admin/deposits"));
    expect(d.body.deposits.length).toBeGreaterThan(0);
    const a = await asAdmin(request(app).get("/api/admin/audit"));
    expect(a.body.events.length).toBeGreaterThan(0);
  });
});
