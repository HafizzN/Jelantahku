import type { DbClient } from "./db";
import { hashPassword } from "./auth";
import { generateVoucherToken } from "./security";

/**
 * Riwayat demo ±6 bulan untuk akun komunitas: setoran terkredit (dengan tanggal lampau),
 * inspeksi, dompet, dampak air, penukaran voucher, dan penarikan dana.
 * Idempoten: donor yang sudah punya setoran "Riwayat demo" dilewati.
 */

export const DEMO_PASSWORD = "Password123!";

export interface CommunityAccount {
  email: string;
  name: string;
  kind: "household" | "umkm";
  organization?: string;
  /** jumlah setoran, rata-rata liter, rentang hari, jumlah setoran dalam 7 hari terakhir */
  plan: { count: number; avgL: number; spanDays: number; recent: number };
}

export const COMMUNITY_ACCOUNTS: CommunityAccount[] = [
  { email: "rosna@jelantahku.id", name: "Rosna Dewi", kind: "household", plan: { count: 18, avgL: 4, spanDays: 180, recent: 1 } },
  { email: "yusril@jelantahku.id", name: "Yusril Hakim", kind: "household", plan: { count: 12, avgL: 3.5, spanDays: 170, recent: 1 } },
  { email: "fitri@jelantahku.id", name: "Fitri Handayani", kind: "household", plan: { count: 11, avgL: 3.25, spanDays: 150, recent: 3 } },
  { email: "bambang@jelantahku.id", name: "Bambang Saputra", kind: "household", plan: { count: 7, avgL: 3, spanDays: 140, recent: 0 } },
  { email: "nurhayati@jelantahku.id", name: "Nurhayati", kind: "household", plan: { count: 5, avgL: 2.5, spanDays: 120, recent: 1 } },
  { email: "rahmat@jelantahku.id", name: "Rahmat Hidayat", kind: "household", plan: { count: 4, avgL: 3.5, spanDays: 9, recent: 3 } },
  { email: "satemaketek@jelantahku.id", name: "Uda Febri", kind: "umkm", organization: "Sate Mak Etek", plan: { count: 15, avgL: 9, spanDays: 180, recent: 1 } },
  { email: "lamangtapai@jelantahku.id", name: "Ni Ratna", kind: "umkm", organization: "Lamang Tapai Bundo", plan: { count: 10, avgL: 7, spanDays: 150, recent: 2 } },
  { email: "kopikawa@jelantahku.id", name: "Uda Rizal", kind: "umkm", organization: "Kopi Kawa Daun Uda", plan: { count: 6, avgL: 4.5, spanDays: 90, recent: 1 } },
];

/** Riwayat tambahan untuk akun demo utama. */
const MAIN_PLANS = {
  siti: { count: 7, avgL: 3, spanDays: 160, recent: 1 },
  umkm: { count: 12, avgL: 10, spanDays: 175, recent: 2 },
};

interface Ctx {
  adminId: string;
  courierId: string;
  zoneIds: string[];
  siti: { accountId: string; donorId: string };
  umkm: { accountId: string; donorId: string };
  upsertAccount: (displayName: string, email: string, password: string) => Promise<string>;
  upsertOrg: (name: string, kind: "culinary", verified: boolean) => Promise<string>;
  upsertMembership: (orgId: string, userId: string, role: "owner") => Promise<void>;
}

const DAY = 86_400_000;
const MARKER = "Riwayat demo";

function rng(seedText: string) {
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Tanggal setoran (hari lalu), dari terlama ke terbaru. */
function scheduleDays(plan: CommunityAccount["plan"], rand: () => number): number[] {
  const older = plan.count - plan.recent;
  const days: number[] = [];
  for (let k = 0; k < older; k++) {
    const span = Math.max(plan.spanDays - 8, 1);
    days.push(Math.round(8 + span * (1 - (k + rand() * 0.8) / Math.max(older, 1))));
  }
  for (let k = 0; k < plan.recent; k++) days.push(1 + Math.floor(rand() * 6));
  return days.sort((a, b) => b - a);
}

/** Jam 09.00 WIB pada `daysAgo` hari yang lalu. */
function wibMorning(daysAgo: number) {
  const d = new Date(Date.now() - daysAgo * DAY);
  const ymd = d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return new Date(`${ymd}T09:00:00+07:00`);
}

async function addHistory(
  client: DbClient,
  ctx: Ctx,
  key: string,
  donorId: string,
  createdBy: string,
  plan: CommunityAccount["plan"],
  opts: { pendingPayout?: boolean } = {}
) {
  const done = await client.query(
    `SELECT 1 FROM deposit WHERE donor_id = $1 AND address_private LIKE $2 LIMIT 1`,
    [donorId, `${MARKER}%`]
  );
  if ((done.rowCount ?? 0) > 0) return;

  const rand = rng(key);
  const water = await client.query<{ id: string; factor: string }>(
    `SELECT id, factor FROM impact_method WHERE metric = 'water' ORDER BY valid_from DESC LIMIT 1`
  );
  const zoneId = ctx.zoneIds[Math.floor(rand() * ctx.zoneIds.length)];
  const rate = (
    await client.query<{ id: string; cash_per_l: string; points_per_l: string }>(
      `SELECT id, cash_per_l, points_per_l FROM rate_plan WHERE zone_id = $1 ORDER BY starts_at ASC LIMIT 1`,
      [zoneId]
    )
  ).rows[0];

  let cash = 0;
  let points = 0;
  for (const daysAgo of scheduleDays(plan, rand)) {
    const at = wibMorning(daysAgo);
    const slotStart = at.toISOString();
    await client.query(
      `INSERT INTO collection_slot (zone_id, starts_at, ends_at, capacity)
       VALUES ($1, $2, $3, 20) ON CONFLICT (zone_id, starts_at) DO NOTHING`,
      [zoneId, slotStart, new Date(at.getTime() + 3 * 3_600_000).toISOString()]
    );
    const slotId = (
      await client.query<{ id: string }>(
        `SELECT id FROM collection_slot WHERE zone_id = $1 AND starts_at = $2`,
        [zoneId, slotStart]
      )
    ).rows[0].id;

    const accepted = Math.max(1, Math.round(plan.avgL * (0.7 + rand() * 0.6) * 4) / 4);
    const rejected = rand() < 0.35 ? 0.25 : 0;
    const offered = accepted + rejected;
    const credited = new Date(at.getTime() + 2 * 3_600_000).toISOString();

    const dep = await client.query<{ id: string }>(
      `INSERT INTO deposit (donor_id, slot_id, rate_id, collector_id, created_by, request_key, address_private,
                            estimated_l, cash_per_l, points_per_l, status, created_at)
       VALUES ($1, $2, $3, $4, $5, gen_random_uuid(), $6, $7, $8, $9, 'credited', $10)
       RETURNING id`,
      [donorId, slotId, rate.id, ctx.courierId, createdBy, `${MARKER} — Kota Padang`, offered,
       rate.cash_per_l, rate.points_per_l, new Date(at.getTime() - 2 * DAY).toISOString()]
    );
    const depId = dep.rows[0].id;
    await client.query(
      `INSERT INTO inspection (deposit_id, offered_l, accepted_l, rejected_l, method, reason,
                               measured_by, measured_at, approved_by, approved_at)
       VALUES ($1, $2, $3, $4, 'volumetric_graduated_cylinder', $5, $6, $7, $8, $9)`,
      [depId, offered, accepted, rejected, rejected > 0 ? "Endapan air di dasar wadah" : null,
       ctx.courierId, at.toISOString(), ctx.adminId, credited]
    );
    const earnCash = Math.round(accepted * Number(rate.cash_per_l));
    const earnPts = Math.floor(accepted * Number(rate.points_per_l));
    cash += earnCash;
    points += earnPts;
    await client.query(
      `INSERT INTO wallet_entry (donor_id, deposit_id, kind, cash_delta, held_delta, points_delta, created_at)
       VALUES ($1, $2, 'earn', $3, 0, $4, $5)`,
      [donorId, depId, earnCash, earnPts, credited]
    );
    if (water.rows[0]) {
      await client.query(
        `INSERT INTO impact_record (deposit_id, shipment_id, method_id, base_l, result, computed_at)
         VALUES ($1, NULL, $2, $3, $4, $5)`,
        [depId, water.rows[0].id, accepted.toFixed(8), (accepted * Number(water.rows[0].factor)).toFixed(8), credited]
      );
    }
  }

  // Penukaran voucher: pakai ±60% poin; voucher lama sudah dipakai, yang baru masih aktif.
  const offers = await client.query<{ id: string; price_points: string; reimbursement: string }>(
    `SELECT id, price_points, reimbursement FROM offer WHERE active = true ORDER BY price_points ASC`
  );
  let budget = Math.floor(points * 0.6);
  let n = 0;
  while (offers.rows.length && n < 6) {
    const o = offers.rows[Math.floor(rand() * offers.rows.length)];
    const cost = Number(o.price_points);
    if (cost > budget) break;
    budget -= cost;
    const daysAgo = Math.max(1, Math.round(5 + rand() * (plan.spanDays * 0.7)));
    const createdAt = new Date(Date.now() - daysAgo * DAY);
    const used = daysAgo > 12;
    const v = await client.query<{ id: string }>(
      `INSERT INTO voucher (donor_id, offer_id, token_key_version, token_hash, points_cost, reimbursement,
                            request_key, expires_at, status, used_at, used_by, created_at)
       VALUES ($1, $2, 1, $3, $4, $5, gen_random_uuid(), $6, $7, $8, $9, $10)
       RETURNING id`,
      [donorId, o.id, `seed-${key}-${n}`, cost, o.reimbursement,
       new Date(createdAt.getTime() + 30 * DAY).toISOString(), used ? "used" : "issued",
       used ? new Date(createdAt.getTime() + 3 * DAY).toISOString() : null, used ? ctx.adminId : null,
       createdAt.toISOString()]
    );
    const { tokenHash } = generateVoucherToken(v.rows[0].id, 1);
    await client.query(`UPDATE voucher SET token_hash = $2 WHERE id = $1`, [v.rows[0].id, tokenHash]);
    await client.query(
      `INSERT INTO wallet_entry (donor_id, voucher_id, kind, cash_delta, held_delta, points_delta, created_at)
       VALUES ($1, $2, 'redeem', 0, 0, $3, $4)`,
      [donorId, v.rows[0].id, -cost, createdAt.toISOString()]
    );
    n++;
  }

  // Penarikan yang sudah dibayar, plus satu yang masih menunggu untuk antrean Admin.
  async function payout(amount: number, daysAgo: number, paid: boolean, idx: number) {
    const at = new Date(Date.now() - daysAgo * DAY);
    const p = await client.query<{ id: string }>(
      `INSERT INTO payout (donor_id, amount, destination_token, status, request_key, external_ref, created_at)
       VALUES ($1, $2, $3, $4, gen_random_uuid(), $5, $6) RETURNING id`,
      [donorId, amount, `BCA-*****${String(1000 + Math.floor(rand() * 8999))}`, paid ? "paid" : "held",
       paid ? `TRF-DEMO-${key.toUpperCase()}-${idx}` : null, at.toISOString()]
    );
    await client.query(
      `INSERT INTO wallet_entry (donor_id, payout_id, kind, cash_delta, held_delta, points_delta, created_at)
       VALUES ($1, $2, 'hold', $3, $4, 0, $5)`,
      [donorId, p.rows[0].id, -amount, amount, at.toISOString()]
    );
    if (paid) {
      await client.query(
        `INSERT INTO wallet_entry (donor_id, payout_id, kind, cash_delta, held_delta, points_delta, created_at)
         VALUES ($1, $2, 'pay', 0, $3, 0, $4)`,
        [donorId, p.rows[0].id, -amount, new Date(at.getTime() + DAY).toISOString()]
      );
    }
  }
  if (cash >= 150_000) {
    const amount = Math.floor((cash * 0.45) / 25_000) * 25_000;
    await payout(amount, Math.round(plan.spanDays / 3), true, 1);
    cash -= amount;
  }
  if (opts.pendingPayout && cash >= 50_000) await payout(50_000, 1, false, 2);
}

export async function seedDemoHistory(client: DbClient, ctx: Ctx) {
  // Setoran komunitas versi seed lama tercatat "hari ini"; mundurkan agar riwayat & tren masuk akal.
  await client.query(
    `WITH legacy AS (
       SELECT dep.id, 20 + 9 * (row_number() OVER (PARTITION BY dep.donor_id ORDER BY dep.id))::int AS days_ago
       FROM deposit dep
       WHERE dep.address_private LIKE 'Alamat demo komunitas%' AND dep.created_at > now() - interval '15 days'
     ), d AS (
       UPDATE deposit SET created_at = now() - make_interval(days => legacy.days_ago + 2)
       FROM legacy WHERE deposit.id = legacy.id RETURNING deposit.id, legacy.days_ago
     )
     UPDATE inspection SET measured_at = now() - make_interval(days => d.days_ago),
                           approved_at = now() - make_interval(days => d.days_ago)
     FROM d WHERE inspection.deposit_id = d.id`
  );

  for (const acc of COMMUNITY_ACCOUNTS) {
    const slug = acc.email.split("@")[0];
    let accountId: string;
    // Akun komunitas versi lama dibuat tanpa kredensial; pasangkan kredensial ke akun itu.
    const legacySubject = `demo:${(acc.organization ? null : acc.name.toLowerCase().replace(/[^a-z]+/g, "-"))}`;
    const hasCred = await client.query(`SELECT 1 FROM credential WHERE email = $1`, [acc.email]);
    const legacy = acc.kind === "household" && (hasCred.rowCount ?? 0) === 0
      ? await client.query<{ id: string }>(`SELECT id FROM account WHERE auth_subject = $1`, [legacySubject])
      : null;
    if (legacy && (legacy.rowCount ?? 0) > 0) {
      accountId = legacy.rows[0].id;
      await client.query(`UPDATE account SET auth_subject = $2 WHERE id = $1`, [accountId, `local:${acc.email}`]);
      await client.query(
        `INSERT INTO credential (account_id, email, password_hash) VALUES ($1, $2, $3)`,
        [accountId, acc.email, hashPassword(DEMO_PASSWORD)]
      );
    } else {
      const display = acc.organization ? `${acc.name} (${acc.organization})` : acc.name;
      accountId = await ctx.upsertAccount(display, acc.email, DEMO_PASSWORD);
    }

    let donorId: string;
    if (acc.kind === "umkm") {
      const orgId = await ctx.upsertOrg(acc.organization!, "culinary", true);
      await ctx.upsertMembership(orgId, accountId, "owner");
      await client.query(
        `INSERT INTO donor (culinary_org_id) VALUES ($1) ON CONFLICT (culinary_org_id) DO NOTHING`,
        [orgId]
      );
      donorId = (await client.query<{ id: string }>(`SELECT id FROM donor WHERE culinary_org_id = $1`, [orgId])).rows[0].id;
    } else {
      donorId = (await client.query<{ id: string }>(`SELECT id FROM donor WHERE person_id = $1`, [accountId])).rows[0].id;
    }
    await addHistory(client, ctx, slug, donorId, accountId, acc.plan, { pendingPayout: slug === "rosna" });
  }

  await addHistory(client, ctx, "siti", ctx.siti.donorId, ctx.siti.accountId, MAIN_PLANS.siti);
  await addHistory(client, ctx, "umkm", ctx.umkm.donorId, ctx.umkm.accountId, MAIN_PLANS.umkm);
}
