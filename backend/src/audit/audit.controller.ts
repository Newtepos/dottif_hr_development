import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { Roles } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Prisma, Role, TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const isoDate = z.iso.date();
const page = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
  from: isoDate.optional(),
  to: isoDate.optional(),
};
const auditQuery = z.object({
  ...page,
  action: z.string().max(60).optional(),
  entityType: z.string().max(40).optional(),
  actorId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
});
const txQuery = z.object({
  ...page,
  userId: z.coerce.number().int().positive().optional(),
  type: z.enum(TransactionType).optional(),
  kind: z.enum(['leave', 'credit']).optional(),
});

const person = { select: { id: true, firstName: true, lastName: true, email: true } } as const;

/** Inclusive date range on createdAt ('to' covers the whole day, UTC). */
const range = (from?: string, to?: string) =>
  from || to
    ? { createdAt: { ...(from && { gte: new Date(`${from}T00:00:00Z`) }), ...(to && { lt: new Date(Date.parse(`${to}T00:00:00Z`) + 86_400_000) }) } }
    : {};

/** Admin: audit trail and balance/credit transaction history (proposal section 14). */
@Roles(Role.ADMIN)
@Controller()
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('audit-logs')
  async logs(@Query(new ZodValidationPipe(auditQuery)) q: z.infer<typeof auditQuery>) {
    const where: Prisma.AuditLogWhereInput = {
      ...range(q.from, q.to),
      ...(q.action && { action: q.action }),
      ...(q.entityType && { entityType: q.entityType }),
      ...(q.actorId && { actorId: q.actorId }),
      ...(q.search && {
        OR: [
          { entityId: q.search },
          { actor: { OR: [{ firstName: { contains: q.search, mode: 'insensitive' } }, { lastName: { contains: q.search, mode: 'insensitive' } }, { email: { contains: q.search, mode: 'insensitive' } }] } },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { actor: person },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /** Distinct actions and entity types, for the filter menus. */
  @Get('audit-logs/filters')
  async filters() {
    const [actions, entityTypes] = await Promise.all([
      this.prisma.auditLog.findMany({ distinct: ['action'], select: { action: true }, orderBy: { action: 'asc' } }),
      this.prisma.auditLog.findMany({ distinct: ['entityType'], select: { entityType: true }, orderBy: { entityType: 'asc' } }),
    ]);
    return { actions: actions.map((a) => a.action), entityTypes: entityTypes.map((e) => e.entityType) };
  }

  @Get('transactions')
  async transactions(@Query(new ZodValidationPipe(txQuery)) q: z.infer<typeof txQuery>) {
    const where: Prisma.BalanceTransactionWhereInput = {
      ...range(q.from, q.to),
      ...(q.userId && { userId: q.userId }),
      ...(q.type && { type: q.type }),
      ...(q.kind === 'leave' && { entitlementId: { not: null } }),
      ...(q.kind === 'credit' && { creditId: { not: null } }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.balanceTransaction.findMany({
        where,
        include: {
          user: person,
          actor: person,
          entitlement: { select: { year: true, leaveType: { select: { name: true } } } },
          credit: { select: { id: true, hours: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.balanceTransaction.count({ where }),
    ]);
    const items = rows.map((r) => ({
      id: r.id,
      type: r.type,
      amount: Number(r.amount),
      unit: r.creditId ? 'hours' : 'days',
      note: r.note,
      createdAt: r.createdAt,
      user: r.user,
      actor: r.actor,
      leaveRequestId: r.leaveRequestId,
      shiftChangeRequestId: r.shiftChangeRequestId,
      target: r.entitlement
        ? `${r.entitlement.leaveType.name} ${r.entitlement.year}`
        : r.credit
          ? `Shift credit #${r.credit.id} (${Number(r.credit.hours)} h)`
          : '',
    }));
    return { items, total, page: q.page, pageSize: q.pageSize };
  }
}
