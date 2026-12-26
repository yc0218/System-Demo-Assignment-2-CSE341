import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = PgDatabase<PgQueryResultHKT, any>;

export interface DatabaseConnection {
  db: Database;
  kind: 'postgres' | 'embedded';
  execute(sql: string): Promise<void>;
  close(): Promise<void>;
}

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), '../migrations');

/**
 * DATABASE_URL set: the PostgreSQL container from docker-compose.yml.
 * Not set: PGlite, which is PostgreSQL compiled to WebAssembly. It runs the
 * same SQL inside the Node process, so a laptop needs no database install.
 */
export async function connectDatabase(options: { url?: string; dataDir?: string }): Promise<DatabaseConnection> {
  if (options.url) {
    const { default: pg } = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const pool = new pg.Pool({ connectionString: options.url });
    pool.on('error', (error) => console.error('Idle database connection failed:', error.message));
    return {
      db: drizzle(pool) as unknown as Database,
      kind: 'postgres',
      execute: async (sql) => void (await pool.query(sql)),
      close: () => pool.end(),
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  if (options.dataDir) mkdirSync(dirname(options.dataDir), { recursive: true });
  const lite = new PGlite(options.dataDir);
  await lite.waitReady;
  return {
    db: drizzle(lite) as unknown as Database,
    kind: 'embedded',
    execute: async (sql) => void (await lite.exec(sql)),
    close: () => lite.close(),
  };
}

/** Runs each migration file once, in name order. */
export async function migrate({ db, execute }: DatabaseConnection): Promise<void> {
  await execute('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
  const { sql } = await import('drizzle-orm');
  const result = (await db.execute(sql`SELECT name FROM schema_migrations`)) as unknown as { rows: { name: string }[] };
  const done = new Set(result.rows.map((row) => row.name));
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    await execute(
      `BEGIN;\n${readFileSync(join(MIGRATIONS, file), 'utf8')}\nINSERT INTO schema_migrations VALUES ('${file}');\nCOMMIT;`,
    );
  }
}
