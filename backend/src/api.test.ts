import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { query, resetDatabase } from "./lib/db";
import { verifyJwt } from "./lib/jwt";
import { DUMMY_ACCOUNTS } from "./lib/dummy-accounts";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_jelantahku_v2_super_secure_2026";

const app = createApp();

describe("JelantahKu v2 — Express 5 API & 5-Role Usage Dashboard", () => {
  beforeAll(async () => {
    await resetDatabase();
    const seedRes = await request(app).post("/api/seed");
    expect(seedRes.status).toBe(200);
    expect(seedRes.body.ok).toBe(true);
  });

  it("leaderboard hanya memuat penyetor dengan liter terkredit, plus ringkasan komunitas", async () => {
    const res = await request(app).get("/api/leaderboard");
    expect(res.status).toBe(200);
    const rows = res.body.leaderboard as any[];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.total_l > 0)).toBe(true);
    expect(rows.some((r) => /Admin|Kurir|Fasilitas/.test(r.name))).toBe(false);
    expect(rows[0].tier.next_at_l === null || rows[0].tier.next_at_l > rows[0].total_l).toBe(true);
    const sum = res.body.summary;
    expect(sum.participants).toBe(rows.length);
    expect(sum.total_l).toBeCloseTo(rows.reduce((t, r) => t + r.total_l, 0), 2);
    expect(sum.co2_saved_kg).toBeGreaterThan(0);
  });

  it("leaderboard 30 hari, perubahan peringkat, dan bintang minggu ini", async () => {
    const all = (await request(app).get("/api/leaderboard")).body;
    const month = (await request(app).get("/api/leaderboard?period=30d")).body;
    expect(all.summary.period).toBe("all");
    expect(month.summary.period).toBe("30d");
    const allById = new Map(all.leaderboard.map((r: any) => [r.donor_id, r.total_l]));
    for (const r of month.leaderboard) {
      expect(r.total_l).toBeLessThanOrEqual(allById.get(r.donor_id) as number);
      expect(r.tier.key).toBe(all.leaderboard.find((x: any) => x.donor_id === r.donor_id).tier.key);
    }
    expect(month.summary.total_l).toBeLessThan(all.summary.total_l);
    for (const r of all.leaderboard) {
      expect(typeof r.gain_7d).toBe("number");
      expect(r.rank_change === null || Number.isInteger(r.rank_change)).toBe(true);
    }
    const maxGain = Math.max(...all.leaderboard.map((r: any) => r.gain_7d));
    expect(maxGain).toBeGreaterThan(0);
    expect(all.summary.star.gain_7d).toBe(maxGain);
    // akun komunitas demo bisa login
    const login = await request(app).post("/api/auth/login").send({ email: "rosna@jelantahku.id", password: "Password123!" });
    expect(login.status).toBe(200);
  });

  it("returns health metadata for Express 5 + Vue 3 stack", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.framework).toContain("Express.js 5");
  });

  it("issues valid HS256 JWT signed with JWT_SECRET on login and enforces auth", async () => {
    const unauthRes = await request(app).get("/api/usage-dashboard");
    expect(unauthRes.status).toBe(401);

    const loginRes = await request(app).post("/api/auth/login").send({
      email: "siti@jelantahku.id",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.ok).toBe(true);
    expect(typeof loginRes.body.token).toBe("string");

    const verified = verifyJwt(loginRes.body.token);
    expect(verified).not.toBeNull();
    expect(verified?.email).toBe("siti@jelantahku.id");

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${loginRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.actor?.email).toBe("siti@jelantahku.id");
  });

  it("serves complete Usage Dashboard analytics for ALL 5 roles", async () => {
    for (const acc of DUMMY_ACCOUNTS) {
      const loginRes = await request(app).post("/api/auth/login").send({
        email: acc.email,
        password: acc.password,
      });
      expect(loginRes.status).toBe(200);
      const token = loginRes.body.token;

      const dashRes = await request(app)
        .get(`/api/usage-dashboard?role=${acc.roleKey}`)
        .set("Authorization", `Bearer ${token}`);

      expect(dashRes.status).toBe(200);
      expect(dashRes.body.activeRole.key).toBe(acc.roleKey);
      expect(Array.isArray(dashRes.body.kpis)).toBe(true);
      expect(dashRes.body.kpis.length).toBe(4);
      expect(dashRes.body.usageSeries.labels.length).toBe(6);
      expect(dashRes.body.breakdown.items.length).toBeGreaterThan(0);
      expect(dashRes.body.gauges.length).toBe(3);
    }
  });

  it("returns public pilot dashboard, booking options, and offers", async () => {
    const [pubDash, bookingOpts, offers] = await Promise.all([
      request(app).get("/api/dashboard"),
      request(app).get("/api/booking/options"),
      request(app).get("/api/offers"),
    ]);
    expect(pubDash.status).toBe(200);
    expect(bookingOpts.status).toBe(200);
    expect(bookingOpts.body.zones.length).toBeGreaterThan(0);
    expect(offers.status).toBe(200);
    expect(offers.body.offers.length).toBeGreaterThan(0);
  });

  it("answers live JelaBot chat queries using PostgreSQL data", async () => {
    const rateChat = await request(app)
      .post("/api/chat")
      .send({ message: "Cek tarif per liter" });
    expect(rateChat.status).toBe(200);
    expect(rateChat.body.ok).toBe(true);
    expect(rateChat.body.reply).toContain("Tarif resmi");

    const calcChat = await request(app)
      .post("/api/chat")
      .send({ message: "Hitung 15 liter jelantah" });
    expect(calcChat.status).toBe(200);
    expect(calcChat.body.reply).toContain("15 liter");
  });
});

describe("Penyederhanaan 5 peran — hak akses", () => {
  async function tokenFor(email: string) {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "Password123!" });
    expect(res.status).toBe(200);
    return res.body.token as string;
  }

  beforeAll(async () => {
    await resetDatabase();
    await request(app).post("/api/seed");
  });

  it("menolak pendaftaran publik sebagai merchant", async () => {
    const res = await request(app).post("/api/auth/register").send({
      displayName: "Toko Baru",
      email: "toko.baru@contoh.id",
      password: "Password123!",
      accountType: "merchant",
      orgName: "Toko Baru",
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_ACCOUNT_TYPE");
  });

  it("route staf dapur UMKM sudah tidak ada", async () => {
    const token = await tokenFor("umkm@jelantahku.id");
    const res = await request(app)
      .post("/api/culinary/staff")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "siti@jelantahku.id" });
    expect(res.status).toBe(404);
  });

  it("admin dapat memvalidasi voucher, rumah tangga tidak", async () => {
    const v = await query<{ id: string }>(`SELECT id FROM voucher LIMIT 1`);
    const voucherId = v.rows[0].id;

    const admin = await tokenFor("admin@jelantahku.id");
    const ok = await request(app)
      .post("/api/vouchers/validate")
      .set("Authorization", `Bearer ${admin}`)
      .send({ tokenOrCode: voucherId, confirmUse: false });
    expect(ok.status).toBe(200);

    const siti = await tokenFor("siti@jelantahku.id");
    const denied = await request(app)
      .post("/api/vouchers/validate")
      .set("Authorization", `Bearer ${siti}`)
      .send({ tokenOrCode: voucherId, confirmUse: false });
    expect(denied.status).toBe(403);
  });

  it("admin memegang akses keuangan dan penelaah", async () => {
    const admin = await tokenFor("admin@jelantahku.id");
    const payout = await request(app)
      .post("/api/payouts/00000000-0000-0000-0000-000000000000/resolve")
      .set("Authorization", `Bearer ${admin}`)
      .send({ outcome: "paid" });
    expect(payout.status).not.toBe(403);

    const impact = await request(app)
      .post("/api/ops/impact-methods")
      .set("Authorization", `Bearer ${admin}`)
      .send({
        metric: "water",
        pathway: "all",
        version: "uji-admin-1",
        factor: 1000,
        scopeNote: "uji",
        source: "uji",
        validFrom: "2026-12-01",
      });
    expect(impact.status).not.toBe(403);
  });
});

describe("Pembatasan peran: setor & tanki fasilitas", () => {
  const login = async (email: string) =>
    (await request(app).post("/api/auth/login").send({ email, password: "Password123!" })).body.token as string;
  const slotId = async () => {
    const opts = (await request(app).get("/api/booking/options")).body;
    const slot = (opts.slots as any[]).find((s) => new Date(s.starts_at) > new Date() && s.available > 2);
    expect(slot).toBeTruthy();
    return slot.id as string;
  };

  beforeAll(async () => {
    await resetDatabase();
    await request(app).post("/api/seed");
  });

  it("kurir, fasilitas, dan admin tidak bisa setor atau membuka dompet", async () => {
    const slot = await slotId();
    for (const email of ["kurir@jelantahku.id", "fasilitas@jelantahku.id", "admin@jelantahku.id"]) {
      const t = await login(email);
      const dep = await request(app).post("/api/deposits").set("Authorization", `Bearer ${t}`)
        .send({ slotId: slot, estimatedL: 5, addressPrivate: "Jl. Uji No. 1, Padang" });
      expect(dep.status, email).toBe(403);
      const wal = await request(app).get("/api/wallet").set("Authorization", `Bearer ${t}`);
      expect(wal.status, email).toBe(403);
    }
  });

  it("rumah tangga dan UMKM tetap bisa setor", async () => {
    const slot = await slotId();
    const siti = await login("siti@jelantahku.id");
    const a = await request(app).post("/api/deposits").set("Authorization", `Bearer ${siti}`)
      .send({ slotId: slot, estimatedL: 5, addressPrivate: "Jl. Siti No. 2, Padang" });
    expect(a.status).toBe(201);
    const umkm = await login("umkm@jelantahku.id");
    const b = await request(app).post("/api/deposits").set("Authorization", `Bearer ${umkm}`)
      .send({ slotId: slot, estimatedL: 10, addressPrivate: "Jl. Usaha No. 3, Padang", asCulinary: true });
    expect(b.status).toBe(201);
  });

  it("fasilitas mengelola tanki miliknya; peran lain ditolak; admin melihat semua", async () => {
    const fac = await login("fasilitas@jelantahku.id");
    const auth = { Authorization: `Bearer ${fac}` };
    const created = await request(app).post("/api/facility/tanks").set(auth)
      .send({ name: "Tanki Uji", address: "Gudang B, Padang", capacityL: 2000, storedL: 150 });
    expect(created.status).toBe(201);
    const id = created.body.tank.id;
    expect(Number(created.body.tank.capacity_l)).toBe(2000);

    const bad = await request(app).post("/api/facility/tanks").set(auth)
      .send({ name: "Tanki Luber", capacityL: 100, storedL: 500 });
    expect(bad.status).toBe(400);

    const upd = await request(app).patch(`/api/facility/tanks/${id}`).set(auth)
      .send({ name: "Tanki Uji 2", address: "Gudang B", capacityL: 2500, storedL: 900, active: true });
    expect(upd.status).toBe(200);
    expect(Number(upd.body.tank.stored_l)).toBe(900);

    const list = await request(app).get("/api/facility/tanks").set(auth);
    expect(list.body.tanks.some((t: any) => t.id === id)).toBe(true);

    for (const email of ["siti@jelantahku.id", "kurir@jelantahku.id", "umkm@jelantahku.id"]) {
      const t = await login(email);
      const r = await request(app).post("/api/facility/tanks").set("Authorization", `Bearer ${t}`)
        .send({ name: "X", capacityL: 10 });
      expect(r.status, email).toBe(403);
    }

    const admin = await login("admin@jelantahku.id");
    const all = await request(app).get("/api/facility/tanks").set("Authorization", `Bearer ${admin}`);
    expect(all.status).toBe(200);
    expect(all.body.tanks.some((t: any) => t.id === id)).toBe(true);

    const del = await request(app).delete(`/api/facility/tanks/${id}`).set(auth);
    expect(del.status).toBe(200);
  });
});

describe("Batch masuk ke tanki fasilitas", () => {
  const login = async (email: string) =>
    (await request(app).post("/api/auth/login").send({ email, password: "Password123!" })).body.token as string;

  beforeAll(async () => {
    await resetDatabase();
    await request(app).post("/api/seed");
  });

  it("tanki penuh ditolak dengan saran tanki lain, lalu isi tanki bertambah otomatis saat diterima", async () => {
    const fac = await login("fasilitas@jelantahku.id");
    const auth = { Authorization: `Bearer ${fac}` };

    const unp = await request(app).post("/api/facility/tanks").set(auth)
      .send({ name: "Tanki UNP", address: "UNP", capacityL: 100, storedL: 100 });
    expect(unp.status).toBe(201);
    const unpId = unp.body.tank.id;

    const batch = (await request(app).get("/api/facility/batches").set(auth)).body.batches
      .find((b: any) => b.status === "sent");
    expect(batch).toBeTruthy();
    const sentL = Number(batch.sent_l);
    const receive = (tankId?: string) =>
      request(app).post(`/api/shipments/${batch.id}/receive`).set(auth)
        .send({ acceptedL: sentL, rejectedL: 0, evidenceContent: "BA uji", tankId });

    // 1. Tanki UNP penuh: ditolak, disarankan tanki lain yang muat
    const blocked = await receive(unpId);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe("TANK_FULL");
    expect(blocked.body.error).toMatch(/Tanki UNP/);
    const names = (blocked.body.details.suggestions as any[]).map((s) => s.name);
    expect(names).toContain("Tanki Utama A");
    expect(names).not.toContain("Tanki UNP");

    const tanksAfterBlock = (await request(app).get("/api/facility/tanks").set(auth)).body.tanks;
    expect(Number(tanksAfterBlock.find((t: any) => t.id === unpId).stored_l)).toBe(100);
    const batchStill = (await request(app).get("/api/facility/batches").set(auth)).body.batches
      .find((b: any) => b.id === batch.id);
    expect(batchStill.status).toBe("sent");

    // 2. Tanpa memilih tanki: otomatis masuk ke tanki dengan ruang paling lega
    const before = tanksAfterBlock.find((t: any) => t.name === "Tanki Utama A");
    const ok = await receive();
    expect(ok.status).toBe(200);
    expect(ok.body.receipt.tank_id).toBe(before.id);
    const after = (await request(app).get("/api/facility/tanks").set(auth)).body.tanks
      .find((t: any) => t.id === before.id);
    expect(Number(after.stored_l)).toBeCloseTo(Number(before.stored_l) + sentL, 3);

    const received = (await request(app).get("/api/facility/batches").set(auth)).body.batches
      .find((b: any) => b.id === batch.id);
    expect(received.tank_name).toBe("Tanki Utama A");
  });
});

describe("Persetujuan takaran dan dompet", () => {
  const login = async (email: string) =>
    (await request(app).post("/api/auth/login").send({ email, password: "Password123!" })).body.token as string;
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    await resetDatabase();
    await request(app).post("/api/seed");
  });

  it("akun selain penyetor yang menyetujui takaran ditolak 403, bukan 500", async () => {
    const [siti, admin, kurir] = await Promise.all(
      ["siti@jelantahku.id", "admin@jelantahku.id", "kurir@jelantahku.id"].map(login)
    );
    const opts = (await request(app).get("/api/booking/options")).body;
    const slot = (opts.slots as any[]).find((s) => new Date(s.starts_at) > new Date() && s.available > 2);
    const dep = await request(app).post("/api/deposits").set(auth(siti))
      .send({ slotId: slot.id, estimatedL: 6, addressPrivate: "Jl. Uji Persetujuan No. 1, Padang" });
    expect(dep.status).toBe(201);
    const depositId = dep.body.depositId ?? dep.body.deposit?.id;
    const kurirId = (await request(app).get("/api/auth/me").set(auth(kurir))).body.actor.id;

    expect((await request(app).post(`/api/deposits/${depositId}/assign`).set(auth(admin)).send({ collectorId: kurirId })).status).toBe(200);
    expect((await request(app).post(`/api/deposits/${depositId}/en-route`).set(auth(kurir))).status).toBe(200);
    expect((await request(app).post(`/api/deposits/${depositId}/inspect`).set(auth(kurir))
      .send({ offeredL: 6, acceptedL: 5.5, rejectedL: 0.5, reason: "Sedikit endapan" })).status).toBe(200);

    const denied = await request(app).post(`/api/deposits/${depositId}/approve`).set(auth(admin));
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("FORBIDDEN");

    const ok = await request(app).post(`/api/deposits/${depositId}/approve`).set(auth(siti));
    expect(ok.status).toBe(200);
  });

  it("dompet mengirim minimum penarikan dari pengaturan admin", async () => {
    const admin = await login("admin@jelantahku.id");
    const set = await request(app).put("/api/admin/settings").set(auth(admin)).send({ minPayoutIdr: 35000 });
    expect(set.status).toBe(200);
    const siti = await login("siti@jelantahku.id");
    const wallet = await request(app).get("/api/wallet").set(auth(siti));
    expect(wallet.status).toBe(200);
    expect(wallet.body.minPayoutIdr).toBe(35000);
  });
});
