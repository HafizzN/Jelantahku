import { NextFunction, Request, Response, Router } from "express";
import {
  getMarginSimulation,
  listAllDeposits,
  listAuditEvents,
  listPendingPayouts,
  listUsers,
  setUserDisabled,
} from "../lib/admin";
import { createManagedAccount, createOrganization } from "../lib/crud";
import { query, withTransaction } from "../lib/db";
import { DomainError } from "../lib/domain";
import { isAdmin } from "../lib/roles";
import { getBusinessSettings, setSetting } from "../lib/settings";
import { requireAuth } from "../middleware/auth";

/** Semua endpoint /api/admin/* — khusus peran Admin. */
export const adminRouter = Router();

adminRouter.use(requireAuth, (req: Request, _res: Response, next: NextFunction) => {
  if (!req.actor || !isAdmin(req.actor)) {
    throw new DomainError("FORBIDDEN", "Khusus Admin");
  }
  next();
});

adminRouter.get("/settings", async (_req, res) => {
  res.json(await getBusinessSettings());
});

adminRouter.put("/settings", async (req, res) => {
  const updates: [("min_payout_idr" | "factory_price_per_l"), unknown][] = [
    ["min_payout_idr", req.body?.minPayoutIdr],
    ["factory_price_per_l", req.body?.factoryPricePerL],
  ];
  await withTransaction(async (client) => {
    for (const [key, raw] of updates) {
      if (raw === undefined || raw === null || raw === "") continue;
      await setSetting(client, req.actor!.id, key, Number(raw));
    }
  });
  res.json(await getBusinessSettings());
});

adminRouter.get("/payouts", async (_req, res) => {
  res.json({ payouts: await listPendingPayouts() });
});

adminRouter.get("/deposits", async (req, res) => {
  const deposits = await listAllDeposits({
    status: String(req.query.status ?? ""),
    q: String(req.query.q ?? ""),
    limit: Number(req.query.limit ?? 50),
  });
  res.json({ deposits });
});

adminRouter.get("/vouchers", async (_req, res) => {
  const [offers, vouchers, settlements, partners] = await Promise.all([
    query(
      `SELECT o.*, org.name AS partner_name
       FROM offer o JOIN organization org ON org.id = o.merchant_id
       ORDER BY o.active DESC, o.title ASC`
    ),
    query(
      `SELECT v.id, v.status, v.points_cost, v.reimbursement, v.created_at, v.used_at,
              o.title, org.name AS partner_name, COALESCE(a.display_name, co.name) AS donor_name
       FROM voucher v
       JOIN offer o ON o.id = v.offer_id
       JOIN organization org ON org.id = o.merchant_id
       JOIN donor d ON d.id = v.donor_id
       LEFT JOIN account a ON a.id = d.person_id
       LEFT JOIN organization co ON co.id = d.culinary_org_id
       ORDER BY v.created_at DESC LIMIT 50`
    ),
    query(
      `SELECT ms.*, o.name AS partner_name, COALESCE(SUM(si.amount), 0)::numeric AS total_idr
       FROM merchant_settlement ms
       JOIN organization o ON o.id = ms.merchant_id
       LEFT JOIN settlement_item si ON si.settlement_id = ms.id
       GROUP BY ms.id, o.name
       ORDER BY ms.period_end DESC LIMIT 30`
    ),
    query(`SELECT id, name, active FROM organization WHERE kind = 'merchant' ORDER BY name ASC`),
  ]);
  res.json({
    offers: offers.rows,
    vouchers: vouchers.rows,
    settlements: settlements.rows,
    partners: partners.rows,
  });
});

adminRouter.post("/partners", async (req, res) => {
  const partner = await createOrganization({
    actorId: req.actor!.id,
    name: String(req.body?.name || ""),
    kind: "merchant",
    verified: true,
  });
  res.status(201).json({ ok: true, partner });
});

adminRouter.post("/staff", async (req, res) => {
  const account = await createManagedAccount({
    actorId: req.actor!.id,
    displayName: String(req.body?.displayName || ""),
    email: String(req.body?.email || ""),
    password: String(req.body?.password || ""),
    role: req.body?.role === "admin" ? "admin" : req.body?.role === "courier" ? "courier" : ("" as any),
  });
  res.status(201).json({ ok: true, account });
});

adminRouter.get("/users", async (req, res) => {
  const users = await listUsers({
    q: String(req.query.q ?? ""),
    role: req.query.role ? String(req.query.role) : undefined,
  });
  res.json({ users });
});

adminRouter.patch("/users/:id", async (req, res) => {
  const user = await setUserDisabled({
    actorId: req.actor!.id,
    targetId: String(req.params.id),
    disabled: req.body?.disabled === true,
  });
  res.json({ ok: true, user });
});

adminRouter.get("/audit", async (req, res) => {
  res.json({ events: await listAuditEvents(Number(req.query.limit ?? 100)) });
});

adminRouter.get("/margin", async (_req, res) => {
  res.json(await getMarginSimulation());
});
