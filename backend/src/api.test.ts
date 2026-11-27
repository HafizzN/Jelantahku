import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app";
import { resetDatabase } from "./lib/db";
import { verifyJwt } from "./lib/jwt";
import { DUMMY_ACCOUNTS } from "./lib/dummy-accounts";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_jelantahku_v2_super_secure_2026";

const app = createApp();

describe("JelantahKu v2 — Express 5 API & 9-Role Usage Dashboard", () => {
  beforeAll(async () => {
    await resetDatabase();
    const seedRes = await request(app).post("/api/seed");
    expect(seedRes.status).toBe(200);
    expect(seedRes.body.ok).toBe(true);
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

  it("serves complete Usage Dashboard analytics for ALL 9 roles", async () => {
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
