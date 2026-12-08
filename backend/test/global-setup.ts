import { execSync } from 'node:child_process';
import pg from 'pg';
import { testDatabaseUrl } from './test-db.js';

/**
 * Prepares the e2e test database (<your db>_test, never your dev database):
 * creates it if missing, applies migrations, empties every table, then seeds demo users.
 */
export default async function setup() {
  const url = testDatabaseUrl();
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.endsWith('_test'))
    throw new Error(`Refusing to reset a non-test database: ${dbName}`);

  const admin = new URL(url);
  admin.pathname = '/postgres';
  const server = new pg.Client({ connectionString: admin.toString() });
  await server.connect();
  const exists = await server.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [dbName],
  );
  if (exists.rowCount === 0) await server.query(`CREATE DATABASE "${dbName}"`);
  await server.end();

  const env = { ...process.env, DATABASE_URL: url, NODE_ENV: 'test' };
  execSync('npx prisma migrate deploy', { env, stdio: 'inherit' });

  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const { rows } = await db.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );
  if (rows.length) {
    await db.query(
      `TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
    );
  }
  await db.end();

  execSync('npx tsx src/database/seed.ts', { env, stdio: 'inherit' });
}
