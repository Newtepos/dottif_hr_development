import { testDatabaseUrl } from './test-db.js';

process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'test-secret-0123456789abcdef0123456789';
