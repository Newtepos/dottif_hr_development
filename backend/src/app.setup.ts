import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { PrismaNotFoundFilter } from './common/prisma-exception.filter.js';

/** Shared by main.ts and the e2e tests so both run the app the same way. */
export function configureApp(app: INestApplication) {
  // Behind a hosting provider's load balancer: trust its X-Forwarded-* headers so req.ip and
  // secure cookies work. TRUST_PROXY=0 turns this off (e.g. when the app is exposed directly).
  const hops = Number(process.env.TRUST_PROXY ?? (process.env.NODE_ENV === 'production' ? 1 : 0));
  if (hops > 0) (app as NestExpressApplication).set('trust proxy', hops);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          // Montserrat comes from Google Fonts (frontend/src/index.css)
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
          connectSrc: ["'self'"],
          objectSrc: ["'self'"], // inline PDF attachments
          frameAncestors: ["'none'"],
          // HSTS already keeps HTTPS sites on HTTPS; upgrading would break plain-HTTP local testing.
          upgradeInsecureRequests: null,
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalFilters(new PrismaNotFoundFilter());
  app.enableShutdownHooks();
}
