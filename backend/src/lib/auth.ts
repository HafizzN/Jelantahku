import crypto from "crypto";
import { query, withTransaction } from "./db";
import { DomainError } from "./domain";
import { checkRateLimit } from "./security";
import { signJwt, verifyJwt } from "./jwt";

export type RegistrationAccountType = "household" | "umkm" | "facility";

const ACCOUNT_TYPE_ALIASES: Record<string, RegistrationAccountType> = {
  household: "household",
  umkm: "umkm",
  culinary: "umkm",
  facility: "facility",
  processor: "facility",
};

/** Normalizes the public registration type; merchant and staff types are no longer public. */
export function normalizeAccountType(raw: unknown): RegistrationAccountType {
  const t = ACCOUNT_TYPE_ALIASES[String(raw ?? "household").trim().toLowerCase()];
  if (!t) {
    throw new DomainError(
      "INVALID_ACCOUNT_TYPE",
      "Jenis akun hanya Rumah Tangga, UMKM, atau Fasilitas Biofuel"
    );
  }
  return t;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new DomainError("INVALID_EMAIL", "Format email tidak valid");
  }
  return normalized;
}

export async function hasAnyAccount(): Promise<boolean> {
  const res = await query<{ has_any: boolean }>(
    `SELECT EXISTS(SELECT 1 FROM account) AS has_any`
  );
  return Boolean(res.rows[0]?.has_any);
}

function normalizeDisplayName(raw: string) {
  const displayName = raw.trim();
  if (displayName.length < 2) {
    throw new DomainError("INVALID_DISPLAY_NAME", "Nama tampilan minimal 2 karakter");
  }
  return displayName;
}

export async function registerAccount(params: {
  displayName: string;
  email: string;
  password: string;
  accountType: RegistrationAccountType | string;
  orgName?: string;
}) {
  const accountType = normalizeAccountType(params.accountType);
  const displayName = normalizeDisplayName(params.displayName);
  const email = normalizeEmail(params.email);
  if (!params.password || params.password.length < 8) {
    throw new DomainError(
      "WEAK_PASSWORD",
      "Kata sandi minimal 8 karakter"
    );
  }

  return withTransaction(async (client) => {
    await client.query(`LOCK TABLE account IN SHARE ROW EXCLUSIVE MODE`);

    const existing = await client.query(
      `SELECT 1 FROM credential WHERE email = $1`,
      [email]
    );
    if (existing.rowCount > 0) {
      throw new DomainError("EMAIL_EXISTS", "Email sudah terdaftar");
    }

    const countRes = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM account`
    );
    const isFirstAdmin = Number(countRes.rows[0].cnt) === 0;

    const cleanOrgName = params.orgName?.trim() || "";
    if (!isFirstAdmin && accountType !== "household" && cleanOrgName.length < 2) {
      throw new DomainError(
        "INVALID_ORG_NAME",
        "Nama usaha atau organisasi wajib diisi (minimal 2 karakter)"
      );
    }

    const accRes = await client.query<{ id: string; display_name: string }>(
      `INSERT INTO account (auth_subject, display_name)
       VALUES ($1, $2)
       RETURNING id, display_name`,
      [`local:${email}`, displayName]
    );
    const accountId = accRes.rows[0].id;

    await client.query(
      `INSERT INTO credential (account_id, email, password_hash)
       VALUES ($1, $2, $3)`,
      [accountId, email, hashPassword(params.password)]
    );

    // Every account gets a personal donor wallet
    await client.query(
      `INSERT INTO donor (person_id, culinary_org_id) VALUES ($1, NULL)`,
      [accountId]
    );

    if (isFirstAdmin) {
      const opOrgRes = await client.query<{ id: string }>(
        `INSERT INTO organization (name, kind, verified_at, active)
         VALUES ($1, 'operator', now(), true)
         RETURNING id`,
        [cleanOrgName || "Operator JelantahKu"]
      );
      const opOrgId = opOrgRes.rows[0].id;
      for (const role of ["ops"] as const) {
        await client.query(
          `INSERT INTO membership (org_id, user_id, role) VALUES ($1, $2, $3)`,
          [opOrgId, accountId, role]
        );
      }
    } else if (accountType === "umkm") {
      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO organization (name, kind, verified_at, active)
         VALUES ($1, 'culinary', NULL, true)
         RETURNING id`,
        [cleanOrgName]
      );
      const orgId = orgRes.rows[0].id;
      await client.query(
        `INSERT INTO membership (org_id, user_id, role) VALUES ($1, $2, 'owner')`,
        [orgId, accountId]
      );
      await client.query(
        `INSERT INTO donor (person_id, culinary_org_id) VALUES (NULL, $1)`,
        [orgId]
      );
    } else if (accountType === "facility") {
      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO organization (name, kind, verified_at, active)
         VALUES ($1, 'processor', now(), true)
         RETURNING id`,
        [cleanOrgName]
      );
      await client.query(
        `INSERT INTO membership (org_id, user_id, role) VALUES ($1, $2, 'ops')`,
        [orgRes.rows[0].id, accountId]
      );
    }

    const rawToken = signJwt({
      sub: accountId,
      email,
      displayName: accRes.rows[0].display_name,
      jti: crypto.randomBytes(16).toString("hex"),
    });
    await client.query(
      `INSERT INTO app_session (token_hash, account_id, expires_at)
       VALUES ($1, $2, now() + interval '7 days')`,
      [hashSessionToken(rawToken), accountId]
    );

    return {
      accountId,
      rawToken,
      isFirstAdmin,
      displayName: accRes.rows[0].display_name,
    };
  });
}

export async function authenticateWithPassword(params: {
  email: string;
  password: string;
}) {
  const email = normalizeEmail(params.email);
  const rate = checkRateLimit(`login:${email}`, 10, 60_000);
  if (!rate.allowed) {
    throw new DomainError(
      "RATE_LIMITED",
      "Terlalu banyak percobaan masuk. Silakan tunggu 1 menit."
    );
  }

  return withTransaction(async (client) => {
    const res = await client.query<{
      account_id: string;
      password_hash: string;
      display_name: string;
      disabled: boolean;
    }>(
      `SELECT c.account_id, c.password_hash, a.display_name, a.disabled
       FROM credential c
       JOIN account a ON a.id = c.account_id
       WHERE c.email = $1`,
      [email]
    );
    if (res.rowCount === 0) {
      throw new DomainError(
        "INVALID_CREDENTIALS",
        "Email atau kata sandi salah"
      );
    }
    const row = res.rows[0];
    if (!verifyPassword(params.password || "", row.password_hash)) {
      throw new DomainError(
        "INVALID_CREDENTIALS",
        "Email atau kata sandi salah"
      );
    }
    if (row.disabled) {
      throw new DomainError("ACCOUNT_DISABLED", "Akun dinonaktifkan oleh operator");
    }

    const rawToken = signJwt({
      sub: row.account_id,
      email,
      displayName: row.display_name,
      jti: crypto.randomBytes(16).toString("hex"),
    });
    await client.query(
      `INSERT INTO app_session (token_hash, account_id, expires_at)
       VALUES ($1, $2, now() + interval '7 days')`,
      [hashSessionToken(rawToken), row.account_id]
    );

    return {
      accountId: row.account_id,
      rawToken,
      displayName: row.display_name,
    };
  });
}

export async function revokeSession(rawToken: string): Promise<void> {
  if (!rawToken) return;
  await query(`DELETE FROM app_session WHERE token_hash = $1`, [
    hashSessionToken(rawToken),
  ]);
}

export async function getAccountIdBySessionToken(
  rawToken: string
): Promise<string | null> {
  if (!rawToken) return null;

  // 1. Jika token adalah JWT, verifikasi signature kriptografis dengan JWT_SECRET
  if (rawToken.includes(".")) {
    const verified = verifyJwt(rawToken);
    if (!verified) return null;
  }

  // 2. Verifikasi status sesi aktif pada database (memastikan belum di-revoke / logout)
  const res = await query<{ account_id: string }>(
    `SELECT s.account_id
     FROM app_session s
     JOIN account a ON a.id = s.account_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND NOT a.disabled`,
    [hashSessionToken(rawToken)]
  );
  return res.rowCount > 0 ? res.rows[0].account_id : null;
}

export async function updateOwnProfile(params: {
  actorId: string;
  displayName: string;
  currentPassword?: string;
  newPassword?: string;
}) {
  const displayName = normalizeDisplayName(params.displayName);

  return withTransaction(async (client) => {
    const upd = await client.query<{
      id: string;
      display_name: string;
    }>(
      `UPDATE account SET display_name = $2
       WHERE id = $1 AND NOT disabled
       RETURNING id, display_name`,
      [params.actorId, displayName]
    );
    if (upd.rowCount === 0) {
      throw new DomainError("NOT_FOUND", "Akun tidak ditemukan");
    }

    if (params.newPassword && params.newPassword.length > 0) {
      if (params.newPassword.length < 8) {
        throw new DomainError(
          "WEAK_PASSWORD",
          "Kata sandi baru minimal 8 karakter"
        );
      }
      const credRes = await client.query<{ password_hash: string }>(
        `SELECT password_hash FROM credential WHERE account_id = $1 FOR UPDATE`,
        [params.actorId]
      );
      if (credRes.rowCount === 0) {
        throw new DomainError(
          "NO_CREDENTIAL",
          "Kredensial kata sandi tidak ditemukan"
        );
      }
      if (
        !params.currentPassword ||
        !verifyPassword(params.currentPassword, credRes.rows[0].password_hash)
      ) {
        throw new DomainError(
          "INVALID_CURRENT_PASSWORD",
          "Kata sandi saat ini tidak sesuai"
        );
      }
      await client.query(
        `UPDATE credential SET password_hash = $2, updated_at = now()
         WHERE account_id = $1`,
        [params.actorId, hashPassword(params.newPassword)]
      );
    }

    return upd.rows[0];
  });
}
