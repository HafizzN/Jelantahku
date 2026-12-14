import crypto from "crypto";
import { Request, Response, Router } from "express";
import QRCode from "qrcode";
import {
  authenticateWithPassword,
  registerAccount,
  revokeSession,
  updateOwnProfile,
} from "../lib/auth";
import {
  createBadgeRule,
  createCollectionSlot,
  createMerchantOffer,
  createRatePlan,
  createZone,
  deleteCollectionSlot,
  deleteDraftShipment,
  deleteMerchantOffer,
  deleteRatePlan,
  deleteZone,
  updateCollectionSlot,
  updateDraftShipment,
  updateMerchantOffer,
  updateRatePlan,
  updateRequestedDeposit,
  updateZone,
} from "../lib/crud";
import { getDatabaseMode, query } from "../lib/db";
import {
  allocateShipmentItems,
  approveDeposit,
  assignCollector,
  bookSlot,
  cancelDeposit,
  checkEligibility,
  createShipmentBatch,
  DomainError,
  getPilotMetricsAndDashboard,
  markCollectorEnRoute,
  markPickupFailed,
  payMerchantSettlement,
  processPendingOutbox,
  receiveShipmentBatch,
  recordInspection,
  redeemOffer,
  registerAndApproveImpactMethod,
  rejectHandoverDuringApproval,
  requestPayout,
  resolvePayout,
  revokeGreenBadge,
  validateOrUseVoucher,
} from "../lib/domain";
import { isAdmin, isCourier, isDonorRole } from "../lib/roles";
import { createTank, deleteTank, listTanks, updateTank } from "../lib/facility";
import { DUMMY_ACCOUNTS } from "../lib/dummy-accounts";
import { handleChatMessage } from "../lib/chat-assistant";
import { getRoleUsageDashboard } from "../lib/role-analytics";
import { getSetting } from "../lib/settings";
import { reconstructVoucherQrToken, storePrivateEvidence } from "../lib/security";
import { seedDummyData } from "../lib/seed";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
} from "../middleware/auth";

export const apiRouter = Router();

// ============================================================================
// SYSTEM, HEALTH, SEED & PUBLIC METRICS
// ============================================================================

apiRouter.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "jelantahku-v2-api",
    framework: "Express.js 5 + Node.js",
    frontend: "Vue.js 3 + Vite",
    database: getDatabaseMode(),
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get("/dashboard", async (_req, res) => {
  await processPendingOutbox();
  const metrics = await getPilotMetricsAndDashboard();
  res.setHeader("Cache-Control", "private, no-store");
  res.json(metrics);
});

// Tier peringkat berdasarkan liter terkredit (urut dari terendah).
const LEADERBOARD_TIERS = [
  { key: "starter", label: "Eco Starter", icon: "🌱", min_l: 0 },
  { key: "river", label: "Penjaga Sungai", icon: "🌿", min_l: 5 },
  { key: "hero", label: "Pahlawan Sirkular", icon: "🌳", min_l: 20 },
  { key: "champion", label: "Juara Biofuel", icon: "🏆", min_l: 50 },
] as const;

apiRouter.get("/leaderboard", async (req, res) => {
  const period = req.query.period === "30d" ? "30d" : "all";
  const days = period === "30d" ? 30 : null;
  // Waktu kredit = saat inspeksi disetujui. prev_l = posisi 7 hari lalu (jendela yang sama digeser 7 hari).
  const lbRes = await query(
    `SELECT d.id AS donor_id,
            COALESCE(o.name, a.display_name) AS name,
            CASE WHEN d.culinary_org_id IS NOT NULL THEN 'culinary' ELSE 'household' END AS kind,
            COUNT(dep.id) FILTER (WHERE cr.ok AND ($1::int IS NULL OR cr.at >= now() - make_interval(days => $1::int)))::int AS credited_visits,
            COALESCE(SUM(i.accepted_l) FILTER (WHERE cr.ok AND ($1::int IS NULL OR cr.at >= now() - make_interval(days => $1::int))), 0)::numeric AS total_l,
            COALESCE(SUM(i.accepted_l) FILTER (WHERE cr.ok AND cr.at < now() - interval '7 days'
                     AND ($1::int IS NULL OR cr.at >= now() - make_interval(days => $1::int + 7))), 0)::numeric AS prev_l,
            COALESCE(SUM(i.accepted_l) FILTER (WHERE cr.ok AND cr.at >= now() - interval '7 days'), 0)::numeric AS gain_7d,
            COALESCE(SUM(i.accepted_l) FILTER (WHERE cr.ok), 0)::numeric AS lifetime_l,
            COALESCE(MAX(wb.available_points), 0)::int AS points
     FROM donor d
     LEFT JOIN organization o ON o.id = d.culinary_org_id
     LEFT JOIN account a ON a.id = d.person_id
     LEFT JOIN deposit dep ON dep.donor_id = d.id
     LEFT JOIN inspection i ON i.deposit_id = dep.id
     LEFT JOIN LATERAL (
       SELECT dep.status = 'credited' AS ok, COALESCE(i.approved_at, i.measured_at, dep.created_at) AS at
     ) cr ON true
     LEFT JOIN wallet_balance wb ON wb.donor_id = d.id
     WHERE COALESCE(a.disabled, false) = false
     GROUP BY d.id, o.name, a.display_name`,
    [days]
  );

  const num = (v: unknown) => Number(Number(v || 0).toFixed(2));
  const byL = (key: "total_l" | "prev_l") =>
    lbRes.rows
      .filter((r) => num(r[key]) > 0)
      .sort((x, y) => num(y[key]) - num(x[key]) || Number(y.credited_visits) - Number(x.credited_visits) || String(x.name).localeCompare(String(y.name)));
  const prevRank = new Map(byL("prev_l").map((r, i) => [r.donor_id, i + 1]));

  const items = byL("total_l").slice(0, 50).map((r, idx) => {
    const totalL = num(r.total_l);
    // Tingkat adalah pencapaian seumur akun, tidak ikut periode yang dipilih.
    const lifetimeL = num(r.lifetime_l);
    const tierIdx = LEADERBOARD_TIERS.reduce((acc, t, i) => (lifetimeL >= t.min_l ? i : acc), 0);
    const tier = LEADERBOARD_TIERS[tierIdx];
    const next = LEADERBOARD_TIERS[tierIdx + 1];
    const before = prevRank.get(r.donor_id);
    return {
      rank: idx + 1,
      donor_id: r.donor_id,
      name: r.name || "Penyetor JelantahKu",
      kind: r.kind,
      credited_visits: Number(r.credited_visits || 0),
      total_l: totalL,
      lifetime_l: lifetimeL,
      gain_7d: num(r.gain_7d),
      /** positif = naik; null = baru masuk papan dalam 7 hari terakhir */
      rank_change: before === undefined ? null : before - (idx + 1),
      water_saved_l: Math.round(totalL * 1000),
      co2_saved_kg: Number((totalL * 2.52).toFixed(1)),
      points: Number(r.points || 0),
      tier: {
        key: tier.key,
        label: tier.label,
        icon: tier.icon,
        min_l: tier.min_l,
        next_label: next?.label ?? null,
        next_at_l: next?.min_l ?? null,
      },
    };
  });

  const totalL = items.reduce((t, r) => t + r.total_l, 0);
  const star = items.reduce<(typeof items)[number] | null>(
    (best, r) => (r.gain_7d > 0 && (!best || r.gain_7d > best.gain_7d) ? r : best),
    null
  );
  res.json({
    updated_at: new Date().toISOString(),
    leaderboard: items,
    tiers: LEADERBOARD_TIERS,
    summary: {
      period,
      participants: items.length,
      total_l: Number(totalL.toFixed(2)),
      deposits: items.reduce((t, r) => t + r.credited_visits, 0),
      co2_saved_kg: Number((totalL * 2.52).toFixed(1)),
      water_saved_l: Math.round(totalL * 1000),
      star: star && { donor_id: star.donor_id, name: star.name, kind: star.kind, gain_7d: star.gain_7d, rank: star.rank },
    },
  });
});

const seedHandler = async (_req: Request, res: Response) => {
  if (process.env.NODE_ENV === "production") {
    res.status(404).json({ ok: false, error: "Not found" });
    return;
  }
  await seedDummyData();
  res.json({
    ok: true,
    message: "Data awal berhasil disiapkan.",
    accounts: DUMMY_ACCOUNTS,
  });
};

apiRouter.get("/seed", seedHandler);
apiRouter.post("/seed", seedHandler);

apiRouter.get("/auth/demo-accounts", (_req, res) => {
  if (process.env.NODE_ENV === "production") {
    res.status(404).json({ ok: false, error: "Not found" });
    return;
  }
  res.json({ accounts: DUMMY_ACCOUNTS });
});

apiRouter.get("/badge/:code", async (req, res) => {
  const code = String(req.params.code || "").trim();
  const badgeRes = await query(
    `SELECT ba.*, COALESCE(o.name, a.display_name) AS org_name, o.verified_at
     FROM badge_award ba
     JOIN donor d ON d.id = ba.donor_id
     LEFT JOIN organization o ON o.id = d.culinary_org_id
     LEFT JOIN account a ON a.id = d.person_id
     WHERE ba.public_code::text = $1`,
    [code]
  );
  if (badgeRes.rowCount === 0) {
    throw new DomainError("NOT_FOUND", "Green Badge tidak ditemukan");
  }
  res.json({ badge: badgeRes.rows[0] });
});

// ============================================================================
// AUTHENTICATION & PROFILE
// ============================================================================

apiRouter.get("/auth/me", (req, res) => {
  res.json({ actor: req.actor ?? null });
});

apiRouter.post("/auth/register", async (req, res) => {
  const result = await registerAccount({
    displayName: req.body?.displayName,
    email: req.body?.email,
    password: req.body?.password,
    accountType: req.body?.accountType || "household",
    orgName: req.body?.orgName,
  });
  setSessionCookie(res, result.rawToken);
  res.status(201).json({
    ok: true,
    token: result.rawToken,
    accountId: result.accountId,
    displayName: result.displayName,
    isFirstAdmin: result.isFirstAdmin,
  });
});

apiRouter.post("/auth/login", async (req, res) => {
  const result = await authenticateWithPassword({
    email: req.body?.email,
    password: req.body?.password,
  });
  setSessionCookie(res, result.rawToken);
  res.json({
    ok: true,
    token: result.rawToken,
    accountId: result.accountId,
    displayName: result.displayName,
  });
});

apiRouter.post("/auth/logout", async (req, res) => {
  if (req.sessionToken) {
    await revokeSession(req.sessionToken);
  }
  clearSessionCookie(res);
  res.json({ ok: true, loggedOut: true });
});

apiRouter.patch("/auth/profile", requireAuth, async (req, res) => {
  const updated = await updateOwnProfile({
    actorId: req.actor!.id,
    displayName: req.body?.displayName,
    currentPassword: req.body?.currentPassword,
    newPassword: req.body?.newPassword,
  });
  res.json({ ok: true, profile: updated });
});

// ============================================================================
// ROLE-SPECIFIC USAGE DASHBOARD ANALYTICS
// ============================================================================

apiRouter.get("/usage-dashboard", requireAuth, async (req, res) => {
  await processPendingOutbox();
  const requestedRole = typeof req.query.role === "string" ? req.query.role : undefined;
  const dashboard = await getRoleUsageDashboard(req.actor!, requestedRole);
  res.setHeader("Cache-Control", "private, no-store");
  res.json(dashboard);
});

// ============================================================================
// SMART CHAT ASSISTANT (JELABOT)
// ============================================================================

apiRouter.post("/chat", async (req, res) => {
  const message = String(req.body?.message || "");
  const response = await handleChatMessage(message, req.actor ?? null);
  res.json({ ok: true, ...response });
});

// ============================================================================
// BOOKING & DEPOSITS
// ============================================================================

apiRouter.get("/booking/options", async (_req, res) => {
  const [zonesRes, ratesRes, slotsRes] = await Promise.all([
    query(`SELECT * FROM zone WHERE active = true ORDER BY name ASC`),
    query(
      `SELECT DISTINCT ON (zone_id) *
       FROM rate_plan
       WHERE starts_at <= now()
       ORDER BY zone_id, starts_at DESC`
    ),
    query(
      `SELECT s.*, z.name AS zone_name,
              COUNT(d.id) FILTER (WHERE d.status NOT IN ('cancelled', 'failed', 'rejected'))::int AS used_count
       FROM collection_slot s
       JOIN zone z ON z.id = s.zone_id
       LEFT JOIN deposit d ON d.slot_id = s.id
       WHERE z.active = true
       GROUP BY s.id, z.name
       ORDER BY s.starts_at ASC`
    ),
  ]);
  res.json({
    zones: zonesRes.rows,
    rates: ratesRes.rows,
    slots: slotsRes.rows.map((s) => ({
      ...s,
      available: Number(s.capacity) - Number(s.used_count),
    })),
  });
});

apiRouter.post("/booking/check", async (req, res) => {
  const result = await checkEligibility({
    zoneId: String(req.body?.zoneId || ""),
    estimatedL: Number(req.body?.estimatedL || 0),
  });
  res.json(result);
});

apiRouter.get("/deposits", requireAuth, async (req, res) => {
  const actor = req.actor!;
  const donorIds = [actor.personal_donor_id, actor.culinary_donor_id].filter(Boolean);
  if (donorIds.length === 0) {
    res.json({ deposits: [] });
    return;
  }
  const depRes = await query(
    `SELECT d.*, z.name AS zone_name, s.starts_at, s.ends_at,
            i.offered_l, i.accepted_l, i.rejected_l, i.method AS inspection_method, i.reason AS inspection_reason,
            CASE WHEN d.donor_id = $2 THEN 'culinary' ELSE 'personal' END AS donor_kind
     FROM deposit d
     JOIN collection_slot s ON s.id = d.slot_id
     JOIN zone z ON z.id = s.zone_id
     LEFT JOIN inspection i ON i.deposit_id = d.id
     WHERE d.donor_id = ANY($1::uuid[])
     ORDER BY d.created_at DESC`,
    [donorIds, actor.culinary_donor_id]
  );
  res.json({ deposits: depRes.rows });
});

apiRouter.post("/deposits", requireAuth, async (req, res) => {
  const actor = req.actor!;
  const donorId =
    req.body?.donorId ||
    (req.body?.asCulinary && actor.culinary_donor_id
      ? actor.culinary_donor_id
      : actor.personal_donor_id);
  if (!donorId) {
    throw new DomainError("DONOR_NOT_FOUND", "Akun penyetor tidak ditemukan");
  }
  const result = await bookSlot({
    actorId: actor.id,
    donorId,
    slotId: String(req.body?.slotId || ""),
    requestKey: String(req.body?.requestKey || crypto.randomUUID()),
    addressPrivate: String(req.body?.addressPrivate || ""),
    estimatedL: Number(req.body?.estimatedL || 0),
    expectedCashPerL: req.body?.expectedCashPerL !== undefined ? Number(req.body.expectedCashPerL) : undefined,
    expectedPointsPerL: req.body?.expectedPointsPerL !== undefined ? Number(req.body.expectedPointsPerL) : undefined,
  });
  res.status(201).json({ ok: true, ...result });
});

apiRouter.patch("/deposits/:id", requireAuth, async (req, res) => {
  const updated = await updateRequestedDeposit({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
    addressPrivate: String(req.body?.addressPrivate || ""),
    estimatedL: Number(req.body?.estimatedL || 0),
  });
  res.json({ ok: true, deposit: updated });
});

apiRouter.post("/deposits/:id/cancel", requireAuth, async (req, res) => {
  const deposit = await cancelDeposit({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
    reason: req.body?.reason,
  });
  res.json({ ok: true, deposit });
});

apiRouter.post("/deposits/:id/assign", requireAuth, async (req, res) => {
  const deposit = await assignCollector({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
    collectorId: String(req.body?.collectorId || ""),
  });
  res.json({ ok: true, deposit });
});

apiRouter.post("/deposits/:id/en-route", requireAuth, async (req, res) => {
  const deposit = await markCollectorEnRoute({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
  });
  res.json({ ok: true, deposit });
});

apiRouter.post("/deposits/:id/fail", requireAuth, async (req, res) => {
  const deposit = await markPickupFailed({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
    reason: String(req.body?.reason || ""),
  });
  res.json({ ok: true, deposit });
});

apiRouter.post("/deposits/:id/inspect", requireAuth, async (req, res) => {
  const result = await recordInspection({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
    offeredL: Number(req.body?.offeredL || 0),
    acceptedL: Number(req.body?.acceptedL || 0),
    rejectedL: Number(req.body?.rejectedL || 0),
    method: req.body?.method,
    reason: req.body?.reason,
  });
  res.json({ ok: true, ...result });
});

apiRouter.post("/deposits/:id/approve", requireAuth, async (req, res) => {
  const result = await approveDeposit({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
  });
  res.json({ ok: true, ...result });
});

apiRouter.post("/deposits/:id/reject", requireAuth, async (req, res) => {
  const deposit = await rejectHandoverDuringApproval({
    actorId: req.actor!.id,
    depositId: String(req.params.id),
    reason: String(req.body?.reason || ""),
  });
  res.json({ ok: true, deposit });
});

// ============================================================================
// WALLET, PAYOUTS, OFFERS & VOUCHERS
// ============================================================================

apiRouter.get("/wallet", requireAuth, async (req, res) => {
  const actor = req.actor!;
  if (!isDonorRole(actor)) {
    throw new DomainError("FORBIDDEN", "Dompet hanya untuk rumah tangga dan UMKM");
  }
  const target =
    req.query.scope === "culinary" && actor.culinary_donor_id
      ? actor.culinary_donor_id
      : actor.personal_donor_id;

  if (!target) {
    throw new DomainError("NOT_FOUND", "Dompet tidak ditemukan");
  }

  const [balRes, ledgerRes, payoutsRes, vouchersRes] = await Promise.all([
    query(`SELECT * FROM wallet_balance WHERE donor_id = $1`, [target]),
    query(
      `SELECT * FROM wallet_entry WHERE donor_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [target]
    ),
    query(
      `SELECT * FROM payout WHERE donor_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [target]
    ),
    query(
      `SELECT v.id, v.status, v.points_cost, v.reimbursement, v.expires_at, v.created_at, v.used_at,
              v.token_key_version, o.title AS offer_title, org.name AS merchant_name
       FROM voucher v
       JOIN offer o ON o.id = v.offer_id
       JOIN organization org ON org.id = o.merchant_id
       WHERE v.donor_id = $1
       ORDER BY v.created_at DESC`,
      [target]
    ),
  ]);

  const vouchersWithQr = await Promise.all(
    vouchersRes.rows.map(async (v) => {
      if (v.status !== "issued") return { ...v, qrToken: null, qrDataUrl: null };
      const qrToken = reconstructVoucherQrToken(v.id, Number(v.token_key_version || 1));
      const qrDataUrl = await QRCode.toDataURL(qrToken, { margin: 1, width: 220 });
      return { ...v, qrToken, qrDataUrl };
    })
  );

  res.json({
    donorId: target,
    balance: balRes.rows[0] || { available_idr: 0, held_idr: 0, available_points: 0 },
    ledger: ledgerRes.rows,
    payouts: payoutsRes.rows,
    vouchers: vouchersWithQr,
    minPayoutIdr: await getSetting("min_payout_idr"),
  });
});

apiRouter.post("/payouts", requireAuth, async (req, res) => {
  const actor = req.actor!;
  const donorId =
    req.body?.donorId ||
    (req.body?.scope === "culinary" && actor.culinary_donor_id
      ? actor.culinary_donor_id
      : actor.personal_donor_id);
  const result = await requestPayout({
    actorId: actor.id,
    donorId: String(donorId),
    amount: Number(req.body?.amount ?? req.body?.amountIdr ?? 0),
    destination: String(req.body?.destination || ""),
    requestKey: String(req.body?.requestKey || crypto.randomUUID()),
  });
  res.status(201).json({ ok: true, ...result });
});

apiRouter.post("/payouts/:id/resolve", requireAuth, async (req, res) => {
  const outcome = req.body?.outcome || (req.body?.decision === "paid" ? "paid" : "failed");
  const result = await resolvePayout({
    actorId: req.actor!.id,
    payoutId: String(req.params.id),
    outcome,
    externalRef: req.body?.externalRef,
    reason: req.body?.reason,
  });
  res.json({ ok: true, ...result });
});

apiRouter.get("/offers", async (_req, res) => {
  const offersRes = await query(
    `SELECT o.*, org.name AS merchant_name
     FROM offer o
     JOIN organization org ON org.id = o.merchant_id
     WHERE o.active = true AND org.active = true
     ORDER BY o.price_points ASC`
  );
  res.json({ offers: offersRes.rows });
});

apiRouter.post("/offers", requireAuth, async (req, res) => {
  const offer = await createMerchantOffer({
    actorId: req.actor!.id,
    merchantId: String(req.body?.merchantId || ""),
    title: String(req.body?.title || ""),
    terms: String(req.body?.terms || "Berlaku di kasir merchant mitra JelantahKu."),
    pricePoints: Number(req.body?.pricePoints ?? req.body?.pointsCost ?? 0),
    reimbursement: Number(req.body?.reimbursement ?? req.body?.reimbursementIdr ?? 0),
    remaining: Number(req.body?.remaining ?? req.body?.stock ?? 0),
    startsAt: req.body?.startsAt,
    endsAt: req.body?.endsAt,
  });
  res.status(201).json({ ok: true, offer });
});

apiRouter.patch("/offers/:id", requireAuth, async (req, res) => {
  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const offer = await updateMerchantOffer({
    actorId: req.actor!.id,
    offerId: String(req.params.id),
    title: String(req.body?.title || ""),
    terms: String(req.body?.terms || "Berlaku di kasir merchant mitra JelantahKu."),
    pricePoints: Number(req.body?.pricePoints ?? req.body?.pointsCost ?? 0),
    reimbursement: Number(req.body?.reimbursement ?? req.body?.reimbursementIdr ?? 0),
    remaining: Number(req.body?.remaining ?? req.body?.stock ?? 0),
    active: Boolean(req.body?.active),
    startsAt: String(req.body?.startsAt || now.toISOString()),
    endsAt: String(req.body?.endsAt || nextMonth.toISOString()),
  });
  res.json({ ok: true, offer });
});

apiRouter.delete("/offers/:id", requireAuth, async (req, res) => {
  const result = await deleteMerchantOffer({
    actorId: req.actor!.id,
    offerId: String(req.params.id),
  });
  res.json({ ok: true, ...result });
});

apiRouter.post("/offers/:id/redeem", requireAuth, async (req, res) => {
  const actor = req.actor!;
  const donorId =
    req.body?.donorId ||
    (req.body?.scope === "culinary" && actor.culinary_donor_id
      ? actor.culinary_donor_id
      : actor.personal_donor_id);
  const result = await redeemOffer({
    actorId: actor.id,
    donorId: String(donorId),
    offerId: String(req.params.id),
    requestKey: String(req.body?.requestKey || crypto.randomUUID()),
  });
  res.status(201).json({ ok: true, ...result });
});

apiRouter.post("/vouchers/validate", requireAuth, async (req, res) => {
  const result = await validateOrUseVoucher({
    actorId: req.actor!.id,
    merchantId: req.body?.merchantId ? String(req.body.merchantId) : undefined,
    tokenOrCode: String(req.body?.tokenOrCode ?? req.body?.qrToken ?? ""),
    confirmUse: req.body?.confirmUse === true || req.body?.mode === "use",
  });
  res.json({ ok: true, ...result });
});

// ============================================================================
// CULINARY BUSINESS, COLLECTOR, MERCHANT, FACILITY & OPS PANELS
// ============================================================================

apiRouter.get("/culinary", requireAuth, async (req, res) => {
  const actor = req.actor!;
  const culinaryMem = actor.memberships.find((m) => m.org_kind === "culinary" && m.org_active);
  if (!culinaryMem || !actor.culinary_donor_id) {
    throw new DomainError("FORBIDDEN", "Akun ini tidak terhubung dengan UMKM kuliner aktif");
  }
  const [staffRes, badgeRes, walletRes, depRes] = await Promise.all([
    query(
      `SELECT m.user_id, m.role, a.display_name, c.email
       FROM membership m
       JOIN account a ON a.id = m.user_id
       LEFT JOIN credential c ON c.account_id = a.id
       WHERE m.org_id = $1
       ORDER BY m.role ASC, a.display_name ASC`,
      [culinaryMem.org_id]
    ),
    query(
      `SELECT * FROM badge_award WHERE donor_id = $1 ORDER BY valid_until DESC LIMIT 1`,
      [actor.culinary_donor_id]
    ),
    query(`SELECT * FROM wallet_balance WHERE donor_id = $1`, [actor.culinary_donor_id]),
    query(
      `SELECT d.*, z.name AS zone_name, i.accepted_l
       FROM deposit d
       JOIN collection_slot s ON s.id = d.slot_id
       JOIN zone z ON z.id = s.zone_id
       LEFT JOIN inspection i ON i.deposit_id = d.id
       WHERE d.donor_id = $1
       ORDER BY d.created_at DESC LIMIT 20`,
      [actor.culinary_donor_id]
    ),
  ]);
  res.json({
    organization: culinaryMem,
    donorId: actor.culinary_donor_id,
    role: actor.culinary_role,
    staff: staffRes.rows,
    badge: badgeRes.rows[0] || null,
    wallet: walletRes.rows[0] || { available_idr: 0, held_idr: 0, available_points: 0 },
    deposits: depRes.rows,
  });
});

apiRouter.get("/collector/tasks", requireAuth, async (req, res) => {
  const actor = req.actor!;
  if (!isCourier(actor) && !isAdmin(actor)) {
    throw new DomainError("FORBIDDEN", "Akses khusus petugas pengumpulan atau operasional");
  }
  const tasksRes = await query(
    `SELECT d.*, z.name AS zone_name, s.starts_at, s.ends_at,
            COALESCE(acc.display_name, org.name) AS donor_name,
            i.offered_l, i.accepted_l, i.rejected_l, i.reason AS inspection_reason
     FROM deposit d
     JOIN collection_slot s ON s.id = d.slot_id
     JOIN zone z ON z.id = s.zone_id
     JOIN donor dn ON dn.id = d.donor_id
     LEFT JOIN account acc ON acc.id = dn.person_id
     LEFT JOIN organization org ON org.id = dn.culinary_org_id
     LEFT JOIN inspection i ON i.deposit_id = d.id
     WHERE d.collector_id = $1 OR ($2 = true AND d.collector_id IS NOT NULL)
     ORDER BY CASE WHEN d.status IN ('assigned','en_route','awaiting_approval') THEN 0 ELSE 1 END,
              s.starts_at ASC`,
    [actor.id, isAdmin(actor)]
  );
  res.json({ tasks: tasksRes.rows });
});

apiRouter.post("/merchant/settlements/:id/pay", requireAuth, async (req, res) => {
  const result = await payMerchantSettlement({
    actorId: req.actor!.id,
    settlementId: String(req.params.id),
    paymentRef: String(req.body?.paymentRef || `STL-${Date.now()}`),
  });
  res.json({ ok: true, ...result });
});

apiRouter.get("/facility/batches", requireAuth, async (req, res) => {
  const actor = req.actor!;
  const procMem = actor.memberships.find((m) => m.org_kind === "processor" && m.org_active);
  const isOps = isAdmin(actor);
  if (!procMem && !isOps) {
    throw new DomainError("FORBIDDEN", "Akses khusus fasilitas pengolah atau operasional");
  }
  const batchesRes = await query(
    `SELECT s.*, o.name AS processor_name,
            COALESCE(SUM(si.allocated_l), 0)::numeric AS sent_l,
            fr.accepted_l, fr.rejected_l, fr.difference_note, fr.received_at, fr.evidence_key,
            fr.tank_id, ft.name AS tank_name
     FROM shipment s
     JOIN organization o ON o.id = s.processor_id
     LEFT JOIN shipment_item si ON si.shipment_id = s.id
     LEFT JOIN facility_receipt fr ON fr.shipment_id = s.id
     LEFT JOIN facility_tank ft ON ft.id = fr.tank_id
     WHERE ($1::uuid IS NULL OR s.processor_id = $1)
     GROUP BY s.id, o.name, fr.shipment_id, ft.name
     ORDER BY s.dispatched_at DESC NULLS LAST, s.batch_code DESC`,
    [isOps ? null : procMem!.org_id]
  );
  res.json({ processor: procMem || null, batches: batchesRes.rows });
});

// Tanki penampungan milik fasilitas biofuel. Fasilitas mengelola tankinya sendiri; Admin melihat & mengelola semua.
const tankInput = (b: any) => ({
  name: String(b?.name || ""),
  address: b?.address ? String(b.address) : null,
  capacityL: Number(b?.capacityL ?? 0),
  storedL: Number(b?.storedL ?? 0),
  active: b?.active === undefined ? true : Boolean(b.active),
  processorId: b?.processorId ? String(b.processorId) : undefined,
});

apiRouter.get("/facility/tanks", requireAuth, async (req, res) => {
  res.json(await listTanks(req.actor!.id));
});

apiRouter.post("/facility/tanks", requireAuth, async (req, res) => {
  const tank = await createTank(req.actor!.id, tankInput(req.body));
  res.status(201).json({ ok: true, tank });
});

apiRouter.patch("/facility/tanks/:id", requireAuth, async (req, res) => {
  const tank = await updateTank(req.actor!.id, String(req.params.id), tankInput(req.body));
  res.json({ ok: true, tank });
});

apiRouter.delete("/facility/tanks/:id", requireAuth, async (req, res) => {
  await deleteTank(req.actor!.id, String(req.params.id));
  res.json({ ok: true });
});

apiRouter.post("/shipments", requireAuth, async (req, res) => {
  const shipment = await createShipmentBatch({
    actorId: req.actor!.id,
    processorId: String(req.body?.processorId || ""),
    batchCode: String(req.body?.batchCode || ""),
    pathway: req.body?.pathway || "biodiesel",
  });
  res.status(201).json({ ok: true, shipment });
});

apiRouter.patch("/shipments/:id", requireAuth, async (req, res) => {
  const shipment = await updateDraftShipment({
    actorId: req.actor!.id,
    shipmentId: String(req.params.id),
    batchCode: String(req.body?.batchCode || ""),
    processorId: String(req.body?.processorId || ""),
    pathway: req.body?.pathway || "biodiesel",
    allocations: Array.isArray(req.body?.allocations) ? req.body.allocations : [],
    dispatchNow: Boolean(req.body?.dispatchNow),
  });
  res.json({ ok: true, shipment });
});

apiRouter.delete("/shipments/:id", requireAuth, async (req, res) => {
  const result = await deleteDraftShipment({
    actorId: req.actor!.id,
    shipmentId: String(req.params.id),
  });
  res.json({ ok: true, ...result });
});

apiRouter.post("/shipments/:id/allocate", requireAuth, async (req, res) => {
  const result = await allocateShipmentItems({
    actorId: req.actor!.id,
    shipmentId: String(req.params.id),
    allocations: Array.isArray(req.body?.allocations) ? req.body.allocations : [],
    dispatchNow: Boolean(req.body?.dispatchNow),
  });
  res.json({ ok: true, ...result });
});

apiRouter.post("/shipments/:id/receive", requireAuth, async (req, res) => {
  const evidenceKey = req.body?.evidenceContent
    ? storePrivateEvidence(
        String(req.params.id),
        String(req.body?.evidenceFileName || "receipt.txt"),
        String(req.body?.evidenceContent)
      )
    : req.body?.evidenceKey || `receipt_${req.params.id}_${Date.now()}.txt`;
  const result = await receiveShipmentBatch({
    actorId: req.actor!.id,
    shipmentId: String(req.params.id),
    acceptedL: Number(req.body?.acceptedL || 0),
    rejectedL: Number(req.body?.rejectedL || 0),
    differenceNote: req.body?.differenceNote,
    evidenceKey,
    tankId: req.body?.tankId ? String(req.body.tankId) : undefined,
  });
  res.json({ ok: true, ...result });
});

apiRouter.get("/ops/overview", requireAuth, async (req, res) => {
  const actor = req.actor!;
  const canOps = isAdmin(actor);
  const canFinance = isAdmin(actor);
  const canReviewer = isAdmin(actor);
  if (!canOps && !canFinance && !canReviewer) {
    throw new DomainError("FORBIDDEN", "Akses khusus Operasional, Keuangan, atau Penelaah");
  }

  const [zones, rates, slots, deposits, collectors, processors, payouts, settlements, methods, rules, badges] =
    await Promise.all([
      query(`SELECT * FROM zone ORDER BY name ASC`),
      query(
        `SELECT r.*, z.name AS zone_name FROM rate_plan r JOIN zone z ON z.id = r.zone_id ORDER BY r.starts_at DESC`
      ),
      query(
        `SELECT s.*, z.name AS zone_name,
                COUNT(d.id) FILTER (WHERE d.status NOT IN ('cancelled','failed','rejected'))::int AS used_count
         FROM collection_slot s JOIN zone z ON z.id = s.zone_id
         LEFT JOIN deposit d ON d.slot_id = s.id
         GROUP BY s.id, z.name ORDER BY s.starts_at DESC`
      ),
      query(
        `SELECT d.*, z.name AS zone_name, COALESCE(acc.display_name, org.name) AS donor_name,
                col.display_name AS collector_name, i.accepted_l
         FROM deposit d
         JOIN collection_slot s ON s.id = d.slot_id
         JOIN zone z ON z.id = s.zone_id
         JOIN donor dn ON dn.id = d.donor_id
         LEFT JOIN account acc ON acc.id = dn.person_id
         LEFT JOIN organization org ON org.id = dn.culinary_org_id
         LEFT JOIN account col ON col.id = d.collector_id
         LEFT JOIN inspection i ON i.deposit_id = d.id
         ORDER BY d.created_at DESC LIMIT 40`
      ),
      query(
        `SELECT DISTINCT a.id, a.display_name
         FROM account a JOIN membership m ON m.user_id = a.id
         JOIN organization o ON o.id = m.org_id
         WHERE o.kind = 'operator' AND o.active = true AND m.role = 'collector' AND NOT a.disabled`
      ),
      query(`SELECT * FROM organization WHERE kind = 'processor' AND active = true ORDER BY name ASC`),
      query(
        `SELECT p.*, COALESCE(a.display_name, o.name) AS donor_name
         FROM payout p JOIN donor d ON d.id = p.donor_id
         LEFT JOIN account a ON a.id = d.person_id
         LEFT JOIN organization o ON o.id = d.culinary_org_id
         ORDER BY p.created_at DESC LIMIT 30`
      ),
      query(
        `SELECT ms.*, o.name AS merchant_name, COALESCE(SUM(si.amount), 0)::numeric AS total_idr
         FROM merchant_settlement ms
         JOIN organization o ON o.id = ms.merchant_id
         LEFT JOIN settlement_item si ON si.settlement_id = ms.id
         GROUP BY ms.id, o.name
         ORDER BY ms.period_end DESC LIMIT 30`
      ),
      query(`SELECT * FROM impact_method ORDER BY valid_from DESC, version DESC`),
      query(`SELECT * FROM badge_rule ORDER BY starts_at DESC`),
      query(
        `SELECT ba.*, COALESCE(o.name, a.display_name) AS org_name
         FROM badge_award ba
         JOIN donor d ON d.id = ba.donor_id
         LEFT JOIN organization o ON o.id = d.culinary_org_id
         LEFT JOIN account a ON a.id = d.person_id
         ORDER BY ba.valid_until DESC`
      ),
    ]);

  res.json({
    permissions: { canOps, canFinance, canReviewer },
    zones: zones.rows,
    rates: rates.rows,
    slots: slots.rows,
    deposits: deposits.rows,
    collectors: collectors.rows,
    processors: processors.rows,
    payouts: payouts.rows,
    settlements: settlements.rows,
    impactMethods: methods.rows,
    badgeRules: rules.rows,
    badges: badges.rows,
  });
});

apiRouter.post("/ops/zones", requireAuth, async (req, res) => {
  const zone = await createZone({
    actorId: req.actor!.id,
    name: String(req.body?.name || ""),
    address: req.body?.address != null ? String(req.body.address) : null,
    active: req.body?.active !== false,
  });
  res.status(201).json({ ok: true, zone });
});

apiRouter.patch("/ops/zones/:id", requireAuth, async (req, res) => {
  const zone = await updateZone({
    actorId: req.actor!.id,
    zoneId: String(req.params.id),
    name: String(req.body?.name || ""),
    address: req.body?.address !== undefined ? String(req.body.address ?? "") : undefined,
    active: Boolean(req.body?.active),
  });
  res.json({ ok: true, zone });
});

apiRouter.delete("/ops/zones/:id", requireAuth, async (req, res) => {
  const result = await deleteZone({ actorId: req.actor!.id, zoneId: String(req.params.id) });
  res.json({ ok: true, ...result });
});

apiRouter.post("/ops/rates", requireAuth, async (req, res) => {
  const rate = await createRatePlan({
    actorId: req.actor!.id,
    zoneId: String(req.body?.zoneId || ""),
    minL: Number(req.body?.minL || 0),
    cashPerL: Number(req.body?.cashPerL || 0),
    pointsPerL: Number(req.body?.pointsPerL || 0),
    startsAt: req.body?.startsAt,
  });
  res.status(201).json({ ok: true, rate });
});

apiRouter.patch("/ops/rates/:id", requireAuth, async (req, res) => {
  const rate = await updateRatePlan({
    actorId: req.actor!.id,
    rateId: String(req.params.id),
    minL: Number(req.body?.minL || 0),
    cashPerL: Number(req.body?.cashPerL || 0),
    pointsPerL: Number(req.body?.pointsPerL || 0),
    startsAt: req.body?.startsAt,
  });
  res.json({ ok: true, rate });
});

apiRouter.delete("/ops/rates/:id", requireAuth, async (req, res) => {
  const result = await deleteRatePlan({ actorId: req.actor!.id, rateId: String(req.params.id) });
  res.json({ ok: true, ...result });
});

apiRouter.post("/ops/slots", requireAuth, async (req, res) => {
  const slot = await createCollectionSlot({
    actorId: req.actor!.id,
    zoneId: String(req.body?.zoneId || ""),
    startsAt: String(req.body?.startsAt || ""),
    endsAt: String(req.body?.endsAt || ""),
    capacity: Number(req.body?.capacity || 1),
  });
  res.status(201).json({ ok: true, slot });
});

apiRouter.patch("/ops/slots/:id", requireAuth, async (req, res) => {
  const slot = await updateCollectionSlot({
    actorId: req.actor!.id,
    slotId: String(req.params.id),
    startsAt: String(req.body?.startsAt || ""),
    endsAt: String(req.body?.endsAt || ""),
    capacity: Number(req.body?.capacity || 1),
  });
  res.json({ ok: true, slot });
});

apiRouter.delete("/ops/slots/:id", requireAuth, async (req, res) => {
  const result = await deleteCollectionSlot({ actorId: req.actor!.id, slotId: String(req.params.id) });
  res.json({ ok: true, ...result });
});

apiRouter.post("/ops/impact-methods", requireAuth, async (req, res) => {
  const method = await registerAndApproveImpactMethod({
    actorId: req.actor!.id,
    metric: req.body?.metric || "water",
    pathway: req.body?.pathway || "all",
    version: String(req.body?.version || `v${Date.now()}`),
    factor: req.body?.factor !== undefined ? Number(req.body.factor) : 1000,
    scopeNote: String(req.body?.scopeNote || "Standar LCA JelantahKu"),
    source: String(req.body?.source || "Kajian LCA Internal"),
    validFrom: String(req.body?.validFrom || new Date().toISOString().slice(0, 10)),
    validTo: req.body?.validTo,
  });
  res.status(201).json({ ok: true, method });
});

apiRouter.post("/ops/badge-rules", requireAuth, async (req, res) => {
  const rule = await createBadgeRule({
    actorId: req.actor!.id,
    version: String(req.body?.version || `r-${Date.now()}`),
    windowDays: Number(req.body?.windowDays || 90),
    minVisits: Number(req.body?.minVisits || 3),
    minL: Number(req.body?.minL || 30),
    startsAt: String(req.body?.startsAt || new Date().toISOString().slice(0, 10)),
  });
  res.status(201).json({ ok: true, rule });
});

apiRouter.post("/ops/badges/:id/revoke", requireAuth, async (req, res) => {
  const badge = await revokeGreenBadge({
    actorId: req.actor!.id,
    publicCodeOrId: String(req.params.id),
    reason: String(req.body?.reason || "Pelanggaran standar lingkungan"),
  });
  res.json({ ok: true, badge });
});

apiRouter.get("/export", requireAuth, async (req, res) => {
  const actor = req.actor!;
  if (!isAdmin(actor)) {
    throw new DomainError("FORBIDDEN", "Hanya Admin yang dapat mengekspor laporan");
  }
  const format = req.query.format === "csv" ? "csv" : "json";
  const [batchesRes, walletsRes] = await Promise.all([
    query(
      `SELECT s.id, s.batch_code, s.pathway, s.status, s.dispatched_at,
              o.name AS processor_name, COALESCE(SUM(si.allocated_l), 0) AS sent_l,
              fr.accepted_l, fr.rejected_l, fr.difference_note
       FROM shipment s
       JOIN organization o ON o.id = s.processor_id
       LEFT JOIN shipment_item si ON si.shipment_id = s.id
       LEFT JOIN facility_receipt fr ON fr.shipment_id = s.id
       GROUP BY s.id, o.name, fr.shipment_id
       ORDER BY s.batch_code ASC`
    ),
    query(
      `SELECT d.id AS donor_id, COALESCE(acc.display_name, org.name) AS donor_name,
              wb.available_idr, wb.held_idr, wb.available_points
       FROM wallet_balance wb
       JOIN donor d ON d.id = wb.donor_id
       LEFT JOIN account acc ON acc.id = d.person_id
       LEFT JOIN organization org ON org.id = d.culinary_org_id
       ORDER BY donor_name ASC`
    ),
  ]);

  if (format === "csv") {
    const header = "batch_code,processor_name,pathway,status,sent_l,accepted_l,rejected_l,difference_note\n";
    const lines = batchesRes.rows
      .map(
        (r) =>
          `"${r.batch_code}","${r.processor_name}","${r.pathway}","${r.status}",${r.sent_l},${r.accepted_l ?? ""},${r.rejected_l ?? ""},"${(r.difference_note || "").replace(/"/g, '""')}"`
      )
      .join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="jelantahku_v2_reconciliation.csv"');
    res.send(header + lines);
    return;
  }

  res.json({
    exported_at: new Date().toISOString(),
    exported_by: actor.display_name,
    batches: batchesRes.rows,
    wallets: walletsRes.rows,
  });
});
