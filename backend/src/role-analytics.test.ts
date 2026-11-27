import { beforeAll, describe, expect, it } from "vitest";
import { authenticateWithPassword } from "./lib/auth";
import { resetDatabase } from "./lib/db";
import { getActorProfile, getPilotMetricsAndDashboard } from "./lib/domain";
import { DUMMY_ACCOUNTS } from "./lib/dummy-accounts";
import { verifyJwt } from "./lib/jwt";
import { getRoleUsageDashboard } from "./lib/role-analytics";
import { seedDummyData } from "./lib/seed";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_jelantahku_v2_super_secure_2026";

describe("JelantahKu v2 — JWT Auth & 9-Role Usage Dashboard Engine", () => {
  beforeAll(async () => {
    await resetDatabase();
    await seedDummyData();
  });

  it("authenticates users with HS256 JWT signed via JWT_SECRET", async () => {
    const res = await authenticateWithPassword({
      email: "operator@jelantahku.id",
      password: "Password123!",
    });
    expect(res.rawToken.split(".").length).toBe(3);

    const payload = verifyJwt(res.rawToken);
    expect(payload).not.toBeNull();
    expect(payload?.email).toBe("operator@jelantahku.id");
    expect(payload?.sub).toBe(res.accountId);
  });

  it("generates complete Usage Dashboard analytics for ALL 9 roles", async () => {
    for (const acc of DUMMY_ACCOUNTS) {
      const login = await authenticateWithPassword({
        email: acc.email,
        password: acc.password,
      });
      const actor = await getActorProfile(login.accountId);
      const dash = await getRoleUsageDashboard(actor, acc.roleKey);

      expect(dash.activeRole.key).toBe(acc.roleKey);
      expect(dash.kpis.length).toBe(4);
      expect(dash.usageSeries.labels.length).toBe(6);
      expect(dash.usageSeries.primary.length).toBe(6);
      expect(dash.breakdown.items.length).toBeGreaterThan(0);
      expect(dash.gauges.length).toBe(3);
      expect(dash.quickActions.length).toBeGreaterThan(0);
    }
  });

  it("computes public pilot metrics cleanly", async () => {
    const metrics = await getPilotMetricsAndDashboard();
    expect(metrics).toBeDefined();
    expect(Number(metrics.collected.total_credited_l)).toBeGreaterThanOrEqual(0);
    expect(metrics.integrity.healthy).toBe(true);
  });
});
