import { DbClient, query } from "./db";
import { DomainError } from "./domain";

/**
 * Pengaturan bisnis berversi. Setiap perubahan menambah baris baru dengan
 * effective_from = now(), sehingga transaksi lama tetap memakai nilai saat itu.
 */
export type SettingKey = "min_payout_idr" | "factory_price_per_l";

export const SETTING_KEYS: SettingKey[] = ["min_payout_idr", "factory_price_per_l"];

/** audit_event.entity_id wajib uuid; semua perubahan pengaturan memakai id tetap ini. */
export const SETTINGS_ENTITY_ID = "00000000-0000-0000-0000-00000000a001";

const DEFAULTS: Record<SettingKey, number> = {
  min_payout_idr: 20000,
  factory_price_per_l: 10000,
};

export interface BusinessSettings {
  minPayoutIdr: number;
  factoryPricePerL: number;
  rates: {
    /** null bila titik belum pernah diberi tarif (titik baru). */
    rateId: string | null;
    zoneId: string;
    zoneName: string;
    zoneActive: boolean;
    cashPerL: number | null;
    pointsPerL: number | null;
    minL: number | null;
    startsAt: string | null;
  }[];
  badgeRule: { version: string; windowDays: number; minVisits: number; minL: number } | null;
  impact: { water: number | null; carbon: { pathway: string; factor: number }[] };
}

export async function getSetting(key: SettingKey, client?: DbClient): Promise<number> {
  const run = client ? client.query.bind(client) : query;
  const res = await run(
    `SELECT value FROM app_setting
     WHERE key = $1 AND effective_from <= now()
     ORDER BY effective_from DESC LIMIT 1`,
    [key]
  );
  return res.rowCount > 0 ? Number(res.rows[0].value) : DEFAULTS[key];
}

export async function setSetting(
  client: DbClient,
  actorId: string,
  key: SettingKey,
  value: number
): Promise<void> {
  if (!SETTING_KEYS.includes(key)) {
    throw new DomainError("INVALID_SETTING", "Pengaturan tidak dikenal");
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new DomainError("INVALID_SETTING_VALUE", "Nilai pengaturan harus angka ≥ 0");
  }
  // clock_timestamp() so two changes in one transaction still get distinct versions.
  await client.query(
    `INSERT INTO app_setting (key, value, effective_from, set_by)
     VALUES ($1, $2, clock_timestamp(), $3)`,
    [key, Math.round(value), actorId]
  );
  await client.query(
    `INSERT INTO audit_event (actor_id, entity_type, entity_id, action, reason)
     VALUES ($1, 'app_setting', $2, 'updated', $3)`,
    [actorId, SETTINGS_ENTITY_ID, `${key} = ${Math.round(value)}`]
  );
}

export async function getBusinessSettings(): Promise<BusinessSettings> {
  const [minPayoutIdr, factoryPricePerL, ratesRes, badgeRes, impactRes] = await Promise.all([
    getSetting("min_payout_idr"),
    getSetting("factory_price_per_l"),
    query(
      `SELECT rp.id AS rate_id, z.id AS zone_id, z.name AS zone_name, z.active AS zone_active,
              rp.cash_per_l, rp.points_per_l, rp.min_l, rp.starts_at
       FROM zone z
       LEFT JOIN LATERAL (
         SELECT * FROM rate_plan r
         WHERE r.zone_id = z.id AND r.starts_at <= now()
         ORDER BY r.starts_at DESC LIMIT 1
       ) rp ON true`
    ),
    query(
      `SELECT version, window_days, min_visits, min_l FROM badge_rule
       WHERE starts_at <= (now() AT TIME ZONE 'Asia/Jakarta')::date
       ORDER BY starts_at DESC, version DESC LIMIT 1`
    ),
    query(
      `SELECT DISTINCT ON (metric, pathway) metric, pathway, factor
       FROM impact_method
       WHERE valid_from <= CURRENT_DATE AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
       ORDER BY metric, pathway, valid_from DESC, version DESC`
    ),
  ]);

  const badge = badgeRes.rows[0];
  return {
    minPayoutIdr,
    factoryPricePerL,
    rates: ratesRes.rows
      .map((r: any) => ({
        rateId: r.rate_id ?? null,
        zoneId: r.zone_id,
        zoneName: r.zone_name,
        zoneActive: Boolean(r.zone_active),
        cashPerL: r.rate_id ? Number(r.cash_per_l) : null,
        pointsPerL: r.rate_id ? Number(r.points_per_l) : null,
        minL: r.rate_id ? Number(r.min_l) : null,
        startsAt: r.rate_id ? new Date(r.starts_at).toISOString() : null,
      }))
      .sort((a, b) => a.zoneName.localeCompare(b.zoneName)),
    badgeRule: badge
      ? {
          version: badge.version,
          windowDays: Number(badge.window_days),
          minVisits: Number(badge.min_visits),
          minL: Number(badge.min_l),
        }
      : null,
    impact: {
      water:
        impactRes.rows.find((r: any) => r.metric === "water") != null
          ? Number(impactRes.rows.find((r: any) => r.metric === "water").factor)
          : null,
      carbon: impactRes.rows
        .filter((r: any) => r.metric === "carbon")
        .map((r: any) => ({ pathway: r.pathway, factor: Number(r.factor) })),
    },
  };
}
