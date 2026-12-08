import { Body, ConflictException, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { IdPipe } from '../common/id.pipe.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Prisma, Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatDate, parseDate } from './leave-calendar.js';

const yearQuery = z.object({ year: z.coerce.number().int().min(2000).max(2100).optional() });
const createHoliday = z.object({ date: z.iso.date('Use the format YYYY-MM-DD'), name: z.string().trim().min(1).max(100) });

/** Public holidays: not counted as leave days. Everyone can read them; administrators maintain them. */
@Controller('holidays')
export class HolidaysController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async list(@Query(new ZodValidationPipe(yearQuery)) { year }: z.infer<typeof yearQuery>) {
    const holidays = await this.prisma.holiday.findMany({
      where: year ? { date: { gte: parseDate(`${year}-01-01`), lte: parseDate(`${year}-12-31`) } } : undefined,
      orderBy: { date: 'asc' },
    });
    return { holidays: holidays.map((h) => ({ id: h.id, date: formatDate(h.date), name: h.name })) };
  }

  @Roles(Role.ADMIN)
  @Post()
  async create(@CurrentUser() actor: AuthUser, @Body(new ZodValidationPipe(createHoliday)) body: z.infer<typeof createHoliday>) {
    try {
      const holiday = await this.prisma.holiday.create({ data: { date: parseDate(body.date), name: body.name } });
      await this.audit.log({ actorId: actor.id, action: 'HOLIDAY_CREATED', entityType: 'Holiday', entityId: holiday.id, details: body });
      return { holiday: { id: holiday.id, date: body.date, name: holiday.name } };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('There is already a holiday on this date');
      }
      throw err;
    }
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() actor: AuthUser, @Param('id', IdPipe) id: number) {
    const holiday = await this.prisma.holiday.delete({ where: { id } });
    await this.audit.log({
      actorId: actor.id,
      action: 'HOLIDAY_DELETED',
      entityType: 'Holiday',
      entityId: id,
      details: { date: formatDate(holiday.date), name: holiday.name },
    });
  }
}
