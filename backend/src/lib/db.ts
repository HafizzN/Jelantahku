import fs from "fs";
import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { Pool, PoolClient } from "pg";

export interface QueryResultRow {
  [column: string]: any;
}

export interface DbClient {
  query<T extends QueryResultRow = any>(
    text: string,
    params?: any[]
  ): Promise<{ rows: T[]; rowCount: number }>;
}

const SQL_DIR = path.resolve(__dirname, "../../sql");

const SCHEMA_VERSION = "v2-express-neon";

const MIGRATIONS = [
  { file: "JelantahKu_PostgreSQL.sql", probe: "jelantahku.account" },
  { file: "JelantahKu_Auth.sql", probe: "jelantahku.credential" },
  { file: "JelantahKu_Settings.sql", probe: "jelantahku.app_setting" },
  { file: "JelantahKu_Facility.sql", probe: "jelantahku.facility_tank" },
  { file: "JelantahKu_TankReceipt.sql", probe: "jelantahku.facility_receipt", column: "tank_id" },
];

let pgliteInstance: PGlite | undefined;
let pgPool: Pool | undefined;
let initPromise: Promise<void> | undefined;
let currentSchemaVersion: string | undefined;
let txQueue: Promise<any> | undefined;

export function getDatabaseMode(): "neon-postgres" | "pglite-memory" | "pglite-disk" {
  if (process.env.DATABASE_URL) return "neon-postgres";
  if (process.env.NODE_ENV === "test" || process.env.PGLITE_MEMORY === "1") {
    return "pglite-memory";
  }
  return "pglite-disk";
}

async function getRawPglite(): Promise<PGlite> {
  if (!pgliteInstance) {
    if (process.env.NODE_ENV === "test" || process.env.PGLITE_MEMORY === "1") {
      pgliteInstance = new PGlite();
    } else {
      const dataDir =
        process.env.JELANTAHKU_DATA_DIR ||
        path.resolve(__dirname, "../../.data/jelantahku-v2-db");
      fs.mkdirSync(dataDir, { recursive: true });
      pgliteInstance = new PGlite(dataDir);
    }
  }
  return pgliteInstance;
}

function getPgPool(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pgPool) {
    const isNeonOrRemote =
      url.includes("neon.tech") ||
      url.includes("sslmode=require") ||
      process.env.PGSSLMODE === "require" ||
      process.env.NODE_ENV === "production";
    pgPool = new Pool({
      connectionString: url,
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: isNeonOrRemote ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pgPool;
}

type RawConn = {
  exec: (sql: string) => Promise<unknown>;
  client: DbClient;
  release: () => void;
};

async function openRaw(): Promise<RawConn> {
  const pool = getPgPool();
  if (pool) {
    const c = await pool.connect();
    return {
      exec: (sql) => c.query(sql),
      client: {
        query: async (text, params) => {
          const r = await c.query(text, params);
          return { rows: r.rows, rowCount: r.rowCount ?? r.rows.length };
        },
      },
      release: () => c.release(),
    };
  }
  return pgliteRawConn(await getRawPglite());
}

function pgliteRawConn(pg: PGlite): RawConn {
  return {
    exec: (sql) => pg.exec(sql),
    client: {
      query: async (text, params) => {
        const r = await pg.query(text, params);
        return { rows: r.rows as any[], rowCount: r.rows.length || r.affectedRows || 0 };
      },
    },
    release: () => {},
  };
}

async function runMigrations(raw: RawConn, reset: boolean): Promise<void> {
  if (reset) await raw.exec(`DROP SCHEMA IF EXISTS jelantahku CASCADE;`);
  for (const m of MIGRATIONS) {
    // Probe tabel (to_regclass) atau, bila ada `column`, kolom pada tabel itu.
    const r = m.column
      ? await raw.client.query(
          `SELECT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = split_part($1, '.', 1) AND table_name = split_part($1, '.', 2)
               AND column_name = $2) AS ok`,
          [m.probe, m.column]
        )
      : await raw.client.query(`SELECT to_regclass($1) IS NOT NULL AS ok`, [m.probe]);
    if (!r.rows[0].ok) {
      const sqlPath = path.join(SQL_DIR, m.file);
      await raw.exec(fs.readFileSync(sqlPath, "utf8"));
    }
  }
  await raw.exec(`SET search_path TO jelantahku, public;`);
}

async function migrate(opts: { reset: boolean }): Promise<void> {
  const pool = getPgPool();
  if (pool) {
    const raw = await openRaw();
    try {
      await runMigrations(raw, opts.reset);
    } finally {
      raw.release();
    }
    return;
  }

  await enqueuePgliteOp(async (pg) => {
    await runMigrations(pgliteRawConn(pg), opts.reset);
  });
}

export async function ensureInitialized(): Promise<void> {
  if (!initPromise || currentSchemaVersion !== SCHEMA_VERSION) {
    currentSchemaVersion = SCHEMA_VERSION;
    initPromise = migrate({ reset: false }).catch((err) => {
      initPromise = undefined;
      currentSchemaVersion = undefined;
      throw err;
    });
  }
  await initPromise;
}

export async function resetDatabase(): Promise<void> {
  await migrate({ reset: true });
  currentSchemaVersion = SCHEMA_VERSION;
  initPromise = Promise.resolve();
}

export async function query<T extends QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  await ensureInitialized();
  const pool = getPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query(`SET search_path TO jelantahku, public;`);
      const res = await client.query(text, params);
      return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
    } finally {
      client.release();
    }
  }
  return enqueuePgliteOp(async (pg) => {
    const res = await pg.query(text, params);
    return {
      rows: res.rows as T[],
      rowCount: res.rows.length || res.affectedRows || 0,
    };
  });
}

function enqueuePgliteOp<R>(fn: (pg: PGlite) => Promise<R>): Promise<R> {
  const prev = txQueue ?? Promise.resolve();
  const next = prev.then(
    async () => {
      const pg = await getRawPglite();
      return fn(pg);
    },
    async () => {
      const pg = await getRawPglite();
      return fn(pg);
    }
  );
  txQueue = next.catch(() => {});
  return next;
}

export async function withTransaction<R>(
  fn: (client: DbClient) => Promise<R>,
  maxRetries = 3
): Promise<R> {
  await ensureInitialized();
  const pool = getPgPool();

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (pool) {
        const pgClient: PoolClient = await pool.connect();
        try {
          await pgClient.query("BEGIN");
          await pgClient.query("SET LOCAL search_path TO jelantahku, public");
          const wrapped: DbClient = {
            query: async (text, params) => {
              const res = await pgClient.query(text, params);
              return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
            },
          };
          const result = await fn(wrapped);
          await pgClient.query("COMMIT");
          return result;
        } catch (err) {
          await pgClient.query("ROLLBACK").catch(() => {});
          throw err;
        } finally {
          pgClient.release();
        }
      }
      return await enqueuePgliteOp(async (pg) => {
        await pg.exec("BEGIN; SET LOCAL search_path TO jelantahku, public;");
        try {
          const wrapped: DbClient = {
            query: async (text, params) => {
              const res = await pg.query(text, params);
              return {
                rows: res.rows as any[],
                rowCount: res.rows.length || res.affectedRows || 0,
              };
            },
          };
          const result = await fn(wrapped);
          await pg.exec("COMMIT;");
          return result;
        } catch (err) {
          await pg.exec("ROLLBACK;").catch(() => {});
          throw err;
        }
      });
    } catch (err: any) {
      const code = err?.code;
      if ((code === "40001" || code === "40P01") && attempt < maxRetries) {
        continue;
      }
      throw err;
    }
  }
  throw new Error("Transaction retry limit exceeded");
}
