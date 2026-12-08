import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx src/database/seed.ts',
  },
  datasource: {
    // process.env (not env()) so `prisma generate` works in Docker builds without a database URL.
    url: process.env.DATABASE_URL ?? '',
  },
});
