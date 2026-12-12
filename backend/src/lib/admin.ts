import { DbClient, query, withTransaction } from "./db";
import { ActorMembership, ActorProfile, DomainError } from "./domain";
import { ProductRole, productRolesOf, requireAdmin } from "./roles";
import { getSetting } from "./settings";

export interface AdminUserRow {
  id: string;
  displayName: string;
  email: string | null;
  roles: ProductRole[];
  disabled: boolean;
  createdAt: string;
}

/** Semua akun beserta 5 peran produknya. Tidak memakai getActorProfile agar akun nonaktif ikut terdaftar. */
export async function listUsers(params: { q?: string; role?: string; limit?: number }): Promise<AdminUserRow[]> {
  const q = params.q?.trim().toLowerCase() || "";
  const limit = Math.min(Math.max(Number(params.limit) || 200, 1), 500);
  const accRes = await query(
    `SELECT a.id, a.display_name, a.disabled, a.created_at, c.email, d.id AS personal_donor_id
     FROM account a
     LEFT JOIN credential c ON c.account_id = a.id
     LEFT JOIN donor d ON d.person_id = a.id
     WHERE $1 = '' OR lower(a.display_name) LIKE '%' || $1 || '%' OR lower(c.email) LIKE '%' || $1 || '%'
     ORDER BY a.created_at DESC
     LIMIT $2`,
    [q, limit]
  );
  const ids = accRes.rows.map((r: any) => r.id);
  const memRes = ids.length
    ? await query(
        `SELECT m.user_id, m.org_id, o.name AS org_name, o.kind AS org_kind, o.active AS org_active,
                o.verified_at AS org_verified_at, m.role, cd.id AS culinary_donor_id
         FROM membership m
         JOIN organization o ON o.id = m.org_id
         LEFT JOIN donor cd ON cd.culinary_org_id = o.id AND o.kind = 'culinary'
         WHERE m.user_id = ANY($1::uuid[])`,
        [ids]
      )
    : { rows: [] as any[] };

  const rows = accRes.rows.map((a: any) => {
    const mems = memRes.rows.filter((m: any) => m.user_id === a.id);
    const ownerOfCulinary = mems.find(
      (m: any) => m.org_kind === "culinary" && m.org_active && m.role === "owner" && m.culinary_donor_id
    );
    const profile: ActorProfile = {
      id: a.id,
      auth_subject: "",
      email: a.email,
      display_name: a.display_name,
      disabled: a.disabled,
      personal_donor_id: a.personal_donor_id,
      culinary_donor_id: ownerOfCulinary?.culinary_donor_id ?? null,
      culinary_role: ownerOfCulinary ? "owner" : null,
      memberships: mems as ActorMembership[],
    };
    return {
      id: a.id,
      displayName: a.display_name,
      email: a.email ?? null,
      roles: productRolesOf(profile),
      disabled: Boolean(a.disabled),
      createdAt: new Date(a.created_at).toISOString(),
    };
  });
  return params.role ? rows.filter((r) => r.roles.includes(params.role as ProductRole)) : rows;
}

export async function setUserDisabled(params: { actorId: string; targetId: string; disabled: boolean }) {
  return withTransaction(async (client: DbClient) => {
    await requireAdmin(client, params.actorId);
    if (params.targetId === params.actorId && params.disabled) {
      throw new DomainError("CANNOT_DISABLE_SELF", "Anda tidak dapat menonaktifkan akun Anda sendiri");
    }
    const res = await client.query(
      `UPDATE account SET disabled = $2 WHERE id = $1 RETURNING id, display_name, disabled`,
      [params.targetId, params.disabled]
    );
    if (res.rowCount === 0) throw new DomainError("NOT_FOUND", "Akun tidak ditemukan");
    if (params.disabled) {
      await client.query(`DELETE FROM app_session WHERE account_id = $1`, [params.targetId]);
    }
    await client.query(
      `INSERT INTO audit_event (actor_id, entity_type, entity_id, action)
       VALUES ($1, 'account', $2, $3)`,
      [params.actorId, params.targetId, params.disabled ? "disabled" : "enabled"]
    );
    return res.rows[0];
  });
}

export async function listAuditEvents(limit = 100) {
  const res = await query(
    `SELECT e.created_at, e.entity_type, e.action, e.reason, a.display_name AS actor_name
     FROM audit_event e
     LEFT JOIN account a ON a.id = e.actor_id
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT $1`,
    [Math.min(Math.max(limit, 1), 500)]
  );
  return res.rows.map((r: any) => ({
    at: new Date(r.created_at).toISOString(),
    actorName: r.actor_name ?? "Sistem",
    entityType: r.entity_type,
    action: r.action,
    reason: r.reason ?? null,
  }));
}

export async function listAllDeposits(params: { status?: string; q?: string; limit?: number }) {
  const limit = Math.min(Math.max(Number(params.limit) || 50, 1), 200);
  const res = await query(
    `SELECT d.id, d.status, d.estimated_l, d.cash_per_l, d.points_per_l, d.created_at,
            d.collector_id, z.name AS zone_name, s.starts_at AS slot_starts_at,
            COALESCE(acc.display_name, org.name) AS donor_name,
            CASE WHEN dn.culinary_org_id IS NULL THEN 'household' ELSE 'umkm' END AS donor_kind,
            col.display_name AS collector_name, i.accepted_l, i.rejected_l
     FROM deposit d
     JOIN collection_slot s ON s.id = d.slot_id
     JOIN zone z ON z.id = s.zone_id
     JOIN donor dn ON dn.id = d.donor_id
     LEFT JOIN account acc ON acc.id = dn.person_id
     LEFT JOIN organization org ON org.id = dn.culinary_org_id
     LEFT JOIN account col ON col.id = d.collector_id
     LEFT JOIN inspection i ON i.deposit_id = d.id
     WHERE ($1 = '' OR d.status = $1)
       AND ($2 = '' OR lower(COALESCE(acc.display_name, org.name)) LIKE '%' || $2 || '%'
                    OR lower(z.name) LIKE '%' || $2 || '%')
     ORDER BY d.created_at DESC
     LIMIT $3`,
    [params.status?.trim() || "", params.q?.trim().toLowerCase() || "", limit]
  );
  return res.rows;
}

/** Semua penarikan yang masih menunggu tindakan admin (tanpa batas "30 terbaru"). */
export async function listPendingPayouts() {
  const res = await query(
    `SELECT p.*, COALESCE(a.display_name, o.name) AS donor_name
     FROM payout p JOIN donor d ON d.id = p.donor_id
     LEFT JOIN account a ON a.id = d.person_id
     LEFT JOIN organization o ON o.id = d.culinary_org_id
     WHERE p.status IN ('held', 'processing', 'review')
     ORDER BY p.created_at ASC`
  );
  return res.rows;
}

/** Simulasi margin kotor 30 hari: (harga jual pabrik − harga beli rata-rata) × liter diterima. */
export async function getMarginSimulation() {
  const factoryPricePerL = await getSetting("factory_price_per_l");
  const res = await query(
    `SELECT COALESCE(SUM(i.accepted_l), 0)::numeric AS liters,
            COALESCE(SUM(i.accepted_l * d.cash_per_l), 0)::numeric AS cost
     FROM inspection i JOIN deposit d ON d.id = i.deposit_id
     WHERE i.measured_at >= now() - interval '30 days' AND d.status = 'credited'`
  );
  const liters = Number(res.rows[0].liters);
  const cost = Number(res.rows[0].cost);
  const avgBuyPricePerL = liters > 0 ? Math.round(cost / liters) : 0;
  return {
    factoryPricePerL,
    avgBuyPricePerL,
    litersLast30d: Number(liters.toFixed(1)),
    grossMarginIdr: Math.round((factoryPricePerL - avgBuyPricePerL) * liters),
  };
}
