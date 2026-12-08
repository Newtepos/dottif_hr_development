import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.js';
import { HealthController } from './health/health.controller.js';
import { LeaveModule } from './leave/leave.module.js';
import { MailModule } from './mail/mail.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { StorageModule } from './storage/storage.module.js';
import { UsersModule } from './users/users.module.js';

/**
 * In production the built React app is copied to ./public next to dist/,
 * and NestJS serves it, so the site and the API share one origin (no CORS).
 * In development Vite serves the frontend and proxies /api to this server.
 */
const frontendDir = join(process.cwd(), 'public');
const serveFrontend = existsSync(join(frontendDir, 'index.html'))
  ? [
      ServeStaticModule.forRoot({
        rootPath: frontendDir,
        exclude: ['/api/{*path}'],
      }),
    ]
  : [];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    PrismaModule,
    AuditModule,
    AuthModule,
    StorageModule,
    UsersModule,
    MailModule,
    LeaveModule,
    ...serveFrontend,
    // Next stages: ShiftChangeModule, ApprovalsModule, NotificationsModule
  ],
  controllers: [HealthController],
})
export class AppModule {}
