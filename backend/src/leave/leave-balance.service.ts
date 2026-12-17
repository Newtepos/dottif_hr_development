import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { todayIn } from '../common/today.js';
import type { Env } from '../config/env.js';
import { LeaveCategory, Prisma, TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { annualEntitlement } from './leave-calendar.js';

type Tx = Prisma.TransactionClient;

/** Leave types that have a yearly balance. Shift Change Leave uses credits instead (src/shift). */
const BALANCE_CATEGORIES: LeaveCategory[] = [LeaveCategory.ANNUAL, LeaveCategory.BUSINESS, LeaveCategory.MEDICAL];

const entitlementInclude = {
  leaveType: { select: { id: true, code: true, name: true, category: true } },
} satisfies Prisma.LeaveEntitlementInclude;

export type EntitlementView = {
  id: number;
  year: number;
  leaveType: { id: number; code: string; name: string; category: LeaveCategory };
  allocatedDays: number;
  reservedDays: number;
  usedDays: number;
  availableDays: number;
};

const toView = (e: Prisma.LeaveEntitlementGetPayload<{ include: typeof entitlementInclude }>): EntitlementView => {
  const allocatedDays = Number(e.allocatedDays);
  const reservedDays = Number(e.reservedDays);
  const usedDays = Number(e.usedDays);
  return {
    id: e.id,
    year: e.year,
    leaveType: e.leaveType,
    allocatedDays,
    reservedDays,
    usedDays,
    availableDays: allocatedDays - reservedDays - usedDays,
  };
};

/**
 * Yearly leave balances (proposal sections 11 and 12).
 * available = allocated - reserved - used. Every change also writes a BalanceTransaction.
 */
@Injectable()
export class LeaveBalanceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LeaveBalanceService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * Yearly reset (proposal 11.4): every hour, make sure every active employee has this year's balances.
   * On 1 January this creates the new year's allocation; unused days of the old year are not carried over,
   * and the old year's balances and history stay as they were. Duplicate allocation is impossible.
   */
  onModuleInit() {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    const run = () => this.yearlyReset().catch((err) => this.logger.error(`Yearly allocation failed: ${err}`));
    void run();
    this.timer = setInterval(run, 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async yearlyReset() {
    const year = this.currentYear();
    const { created } = await this.allocateYearForAll(year);
    if (created > 0) {
      this.logger.log(`Allocated ${created} balance(s) for ${year}`);
      await this.audit.log({ actorId: null, action: 'YEARLY_ALLOCATION', entityType: 'LeaveEntitlement', entityId: String(year), details: { year, created } });
    }
    return { year, created };
  }

  currentYear(): number {
    return Number(todayIn(this.config.get('APP_TIMEZONE', { infer: true })).slice(0, 4));
  }

  /**
   * Creates the user's balances for a year if missing. Safe to call any number of times:
   * the unique (user, type, year) key plus ON CONFLICT DO NOTHING prevents duplicate allocation.
   */
  async ensureYear(userId: number, year: number, tx: Tx = this.prisma): Promise<number> {
    const [user, types] = await Promise.all([
      tx.user.findUniqueOrThrow({ where: { id: userId }, select: { startDate: true } }),
      tx.leaveType.findMany({
        where: { category: { in: BALANCE_CATEGORIES }, parentId: null, isActive: true },
        select: { id: true, category: true, maxDaysPerYear: true },
      }),
    ]);

    const rows = types.map((t) => ({
      userId,
      leaveTypeId: t.id,
      year,
      allocatedDays:
        t.category === LeaveCategory.ANNUAL ? annualEntitlement(user.startDate, year) : Number(t.maxDaysPerYear ?? 0),
    }));
    const created = await tx.leaveEntitlement.createManyAndReturn({ data: rows, skipDuplicates: true });
    if (created.length) {
      await tx.balanceTransaction.createMany({
        data: created.map((e) => ({
          userId,
          type: TransactionType.ALLOCATE,
          amount: e.allocatedDays,
          entitlementId: e.id,
          note: `Allocation for ${year}`,
        })),
      });
    }
    return created.length;
  }

  /** Allocates a year for every active employee. Returns how many balances were created. */
  async allocateYearForAll(year: number): Promise<{ created: number }> {
    const users = await this.prisma.user.findMany({ where: { isActive: true }, select: { id: true } });
    let created = 0;
    for (const u of users) created += await this.ensureYear(u.id, year);
    return { created };
  }

  async forUser(userId: number, year: number): Promise<EntitlementView[]> {
    await this.ensureYear(userId, year);
    const rows = await this.prisma.leaveEntitlement.findMany({
      where: { userId, year },
      include: entitlementInclude,
      orderBy: { leaveType: { sortOrder: 'asc' } },
    });
    return rows.map(toView);
  }

  /** Admin overview: every active employee with their balances for the year. */
  async overview(year: number) {
    await this.allocateYearForAll(year);
    const users = await this.prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        position: true,
        startDate: true,
        entitlements: { where: { year }, include: entitlementInclude, orderBy: { leaveType: { sortOrder: 'asc' } } },
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
    return users.map(({ entitlements, ...u }) => ({ ...u, balances: entitlements.map(toView) }));
  }

  /**
   * Approved leave of one employee that falls in `year` (all leave types, Shift Change Leave included).
   * A request across 1 January is listed in both years; `daysInYear` is the part charged to `year`.
   */
  async approvedLeave(userId: number, year: number) {
    const rows = await this.prisma.leaveRequest.findMany({
      where: {
        userId,
        status: 'APPROVED',
        startDate: { lte: new Date(`${year}-12-31T00:00:00Z`) },
        endDate: { gte: new Date(`${year}-01-01T00:00:00Z`) },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        startPortion: true,
        endPortion: true,
        totalDays: true,
        hours: true,
        leaveType: { select: { id: true, code: true, name: true, category: true } },
        yearSplits: { where: { year }, select: { days: true } },
      },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ yearSplits, ...r }) => ({
      ...r,
      totalDays: Number(r.totalDays),
      hours: r.hours === null ? null : Number(r.hours),
      daysInYear: yearSplits.length ? Number(yearSplits[0].days) : Number(r.totalDays),
    }));
  }

  async transactions(entitlementId: number) {
    const rows = await this.prisma.balanceTransaction.findMany({
      where: { entitlementId },
      select: {
        id: true,
        type: true,
        amount: true,
        note: true,
        leaveRequestId: true,
        createdAt: true,
        actor: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
  }

  /** Manual admin adjustment of the allocation (business rule 10: reason required). */
  async adjust(actor: AuthUser, entitlementId: number, days: number, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.$executeRaw`
        UPDATE "LeaveEntitlement"
        SET "allocatedDays" = "allocatedDays" + ${days}, "updatedAt" = now()
        WHERE id = ${entitlementId}
          AND "allocatedDays" + ${days} >= "reservedDays" + "usedDays"
          AND "allocatedDays" + ${days} >= 0`;
      if (changed === 0) {
        const exists = await tx.leaveEntitlement.findUnique({ where: { id: entitlementId }, select: { id: true } });
        if (!exists) throw new NotFoundException('Balance not found');
        throw new BadRequestException('The allocation cannot go below the days already reserved or used');
      }
      const e = await tx.leaveEntitlement.findUniqueOrThrow({ where: { id: entitlementId }, include: entitlementInclude });
      await tx.balanceTransaction.create({
        data: { userId: e.userId, type: TransactionType.ADJUST, amount: days, note: reason, entitlementId, actorId: actor.id },
      });
      await this.audit.log(
        {
          actorId: actor.id,
          action: 'ENTITLEMENT_ADJUSTED',
          entityType: 'LeaveEntitlement',
          entityId: entitlementId,
          details: { userId: e.userId, year: e.year, leaveType: e.leaveType.code, days, reason },
        },
        tx,
      );
      return toView(e);
    });
  }

  // --- Movements used by leave requests (this stage) and approvals (Stage 5) -------------------

  /** Holds days for a pending request. Returns false when the balance is too low (nothing changes). */
  async reserve(tx: Tx, entitlementId: number, days: number): Promise<boolean> {
    const changed = await tx.$executeRaw`
      UPDATE "LeaveEntitlement"
      SET "reservedDays" = "reservedDays" + ${days}, "updatedAt" = now()
      WHERE id = ${entitlementId}
        AND "allocatedDays" - "reservedDays" - "usedDays" >= ${days}`;
    return changed === 1;
  }

  /** Pending request rejected or cancelled: give the held days back. */
  async release(tx: Tx, entitlementId: number, days: number) {
    await tx.$executeRaw`
      UPDATE "LeaveEntitlement" SET "reservedDays" = "reservedDays" - ${days}, "updatedAt" = now()
      WHERE id = ${entitlementId}`;
  }

  /** Request approved: held days become used. */
  async consume(tx: Tx, entitlementId: number, days: number) {
    await tx.$executeRaw`
      UPDATE "LeaveEntitlement"
      SET "reservedDays" = "reservedDays" - ${days}, "usedDays" = "usedDays" + ${days}, "updatedAt" = now()
      WHERE id = ${entitlementId}`;
  }

  /** Approved request cancelled by a supervisor: used days come back. */
  async restore(tx: Tx, entitlementId: number, days: number) {
    await tx.$executeRaw`
      UPDATE "LeaveEntitlement" SET "usedDays" = "usedDays" - ${days}, "updatedAt" = now()
      WHERE id = ${entitlementId}`;
  }
}
