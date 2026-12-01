import "server-only";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { SCHEMA } from "./schema";

export type Row = Record<string, unknown>;
export interface Queryable {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Database extends Queryable {
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Embedded PostgreSQL (PGlite). `memory://` gives a throwaway database for tests. */
export async function openPglite(dataDir: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (!dataDir.startsWith("memory://")) mkdirSync(dataDir, { recursive: true });
  const db = await PGlite.create(dataDir);
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      return (await db.query(sql, params)).rows as T[];
    },
    async exec(sql) {
      await db.exec(sql);
    },
    transaction: (fn) =>
      db.transaction((tx) =>
        fn({ query: async <T>(sql: string, params: unknown[] = []) => (await tx.query(sql, params)).rows as T[] }),
      ) as ReturnType<typeof fn>,
    close: () => db.close(),
  };
}

async function openPostgres(url: string): Promise<Database> {
  const { Pool } = (await import("pg")).default;
  const pool = new Pool({ connectionString: url, max: 5 });
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      return (await pool.query(sql, params)).rows as T[];
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn({ query: async <T>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as T[] });
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback");
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** The embedded database supports one process at a time; refuse a second one instead of corrupting data. */
function claimDataDir(dir: string) {
  const lock = `${dir}.lock`;
  mkdirSync(path.dirname(lock), { recursive: true });
  try {
    writeFileSync(lock, String(process.pid), { flag: "wx" });
    return;
  } catch {}
  const owner = Number(readFileSync(lock, "utf8"));
  if (owner && owner !== process.pid && isAlive(owner))
    throw new Error(`The local database is in use by process ${owner}. Stop that server first, or delete ${lock} if it is stale.`);
  writeFileSync(lock, String(process.pid));
}

function isAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function createDatabase(): Promise<Database> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return openPostgres(url);
  const dir = path.resolve(/*turbopackIgnore: true*/ process.env.PGLITE_DIR || ".data/pglite");
  claimDataDir(dir);
  return openPglite(dir);
}

export async function migrate(db: Database) {
  await db.exec(SCHEMA);
}

const globalForDb = globalThis as unknown as { __esDb?: Promise<Database> };

/** Process-wide connection; creates the schema and demo data on first use. */
export async function getDb(): Promise<Database> {
  // Never open the database while Next.js is prerendering at build time.
  await connection();
  globalForDb.__esDb ??= (async () => {
    const db = await createDatabase();
    await migrate(db);
    const { seedIfEmpty } = await import("./seed");
    await seedIfEmpty(db);
    return db;
  })().catch((e) => {
    globalForDb.__esDb = undefined;
    throw e;
  });
  return globalForDb.__esDb;
}
