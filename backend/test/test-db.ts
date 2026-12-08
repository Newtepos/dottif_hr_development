import 'dotenv/config';

/** The e2e tests never touch your dev database: they use the same server with "_test" added to the database name. */
export function testDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw)
    throw new Error(
      'DATABASE_URL is not set (copy backend/.env.example to backend/.env)',
    );
  const url = new URL(raw);
  const db = url.pathname.slice(1);
  if (!db.endsWith('_test')) url.pathname = `/${db}_test`;
  return url.toString();
}
