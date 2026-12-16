import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../auth/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * GET /api/health: checks the app and the database (use it by hand, or after a deploy).
 * GET /api/health/live: checks only that the app answers, without touching the database.
 * Fly's frequent health check and uptime monitors use /live, so they don't keep a
 * scale-to-zero database (Neon free plan) awake around the clock.
 */
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'down',
      });
    }
    return { status: 'ok', database: 'up' };
  }

  @Get('live')
  live() {
    return { status: 'ok' };
  }
}
