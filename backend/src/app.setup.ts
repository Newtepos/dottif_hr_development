import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { PrismaNotFoundFilter } from './common/prisma-exception.filter.js';

/** Shared by main.ts and the e2e tests so both run the app the same way. */
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalFilters(new PrismaNotFoundFilter());
  app.enableShutdownHooks();
}
