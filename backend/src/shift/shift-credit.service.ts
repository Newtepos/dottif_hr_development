import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { addDays, addMonths, dateIn, startOfDayIn, todayIn } from '../common/today.js';
import type { Env } from '../config/env.js';
import { CreditStatus, Prisma, TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Tx = Prisma.TransactionClient;

const EXPIRING_SOON_DAYS = 7;

const creditSelect = {
  id: true,
  userId: true,
  hours: true,
  reservedHours: true,
  usedHours: true,
  status: true,
  issuedAt: true,
  expiresAt: true,
  shiftChangeRequest: { select: { id: true, workDate: true } },
} satisfies Prisma.ShiftCreditSelect;

type CreditRow = Prisma.ShiftCreditGetPayload<{ select: typeof creditSelect }>;

/**
 * Shift Change credits (proposal sections 7 and 12). Credits are kept in hours.
 * available = hours - reservedHours - usedHours, while the credit has not expired or been cancelled.
 * Every change writes a BalanceTransaction with the change in available hours.
 */
@Injectable()
export class ShiftCreditService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ShiftCreditService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onModuleInit() {
    // Hourly sweep; reads also expire credits first, so this only keeps the stored status tidy.
    this.timer = setInterval(() => {
      this.expireDue().catch((err) => this.logger.error(`Credit expiry failed: ${err}`));
    }, 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  get hoursPerDay(): number {
    return this.config.get('SHIFT_HOURS_PER_DAY', { infer: true });
  }

  private get timeZone(): string {
    return this.config.get('APP_TIMEZONE', { infer: true });
  }

  /** Last day a credit for extra work done on `workDate` ('YYYY-MM-DD') can be used: the same date next month. */
  lastValidDayFor(workDate: string) {
    const months = this.config.get('SHIFT_CREDIT_VALID_MONTHS', { infer: true });
    return addMonths(workDate, months);
  }

  /** Counted from the work date, not the approval date; expires at the midnight after the last valid day (company time zone). */
  expiryFor(workDate: string) {
    return startOfDayIn(addDays(this.lastValidDayFor(workDate), 1), this.timeZone);
  }

  toView(c: CreditRow, now = new Date()) {
    const hours = Number(c.hours);
    const reservedHours = Number(c.reservedHours);
    const usedHours = Number(c.usedHours);
    const live = c.status !== CreditStatus.CANCELLED && c.expiresAt > now;
    const availableHours = live ? hours - reservedHours - usedHours : 0;
    return {
      id: c.id,
      status: c.status,
      hours,
      reservedHours,
      usedHours,
      availableHours,
      issuedAt: c.issuedAt,
      expiresAt: c.expiresAt,
      /** Last day the credit can be used, in the company time zone. */
      validUntil: dateIn(new Date(c.expiresAt.getTime() - 1), this.timeZone),
      expiringSoon: availableHours > 0 && c.expiresAt.getTime() - now.getTime() < EXPIRING_SOON_DAYS * 86_400_000,
      workDate: c.shiftChangeRequest.workDate.toISOString().slice(0, 10),
      shiftChangeRequestId: c.shiftChangeRequest.id,
    };
  }

  /** Marks credits whose time is up. The unreserved remainder is written off with an EXPIRE row. */
  async expireDue() {
    const due = await this.prisma.shiftCredit.findMany({
      where: { status: CreditStatus.AVAILABLE, expiresAt: { lte: new Date() } },
      select: { id: true },
    });
    for (const { id } of due) {
      await this.prisma.$transaction(async (tx) => {
        const c = await tx.shiftCredit.findUniqueOrThrow({ where: { id } });
        if (c.status !== CreditStatus.AVAILABLE) return; // another sweep got here first
        const remaining = Number(c.hours) - Number(c.reservedHours) - Number(c.usedHours);
        const next = this.statusFor(c);
        const updated = await tx.shiftCredit.updateMany({
          where: { id, status: CreditStatus.AVAILABLE },
          data: { status: next },
        });
        if (updated.count === 1) {
          if (remaining > 0) {
            await tx.balanceTransaction.create({
              data: { userId: c.userId, type: TransactionType.EXPIRE, amount: -remaining, creditId: id, note: 'Credit expired' },
            });
          }
          await this.audit.log(
            { actorId: null, action: 'SHIFT_CREDIT_EXPIRED', entityType: 'ShiftCredit', entityId: id, details: { userId: c.userId, hoursExpired: remaining } },
            tx,
          );
        }
      });
    }
    return due.length;
  }

  /** The signed-in employee's credits: totals, credits close to expiry and the full list. */
  async summary(userId: number) {
    await this.expireDue();
    const rows = await this.prisma.shiftCredit.findMany({
      where: { userId },
      select: creditSelect,
      orderBy: [{ expiresAt: 'desc' }],
    });
    const now = new Date();
    const credits = rows.map((r) => this.toView(r, now));
    const availableHours = credits.reduce((s, c) => s + c.availableHours, 0);
    const reservedHours = credits
      .filter((c) => c.status !== CreditStatus.CANCELLED)
      .reduce((s, c) => s + c.reservedHours, 0);
    return {
      hoursPerDay: this.hoursPerDay,
      availableHours,
      availableDays: Math.floor((availableHours / this.hoursPerDay) * 2) / 2,
      reservedHours,
      expiringSoon: credits.filter((c) => c.expiringSoon).sort((a, b) => +a.expiresAt - +b.expiresAt),
      credits,
    };
  }

  /** Credits that can pay for leave right now, soonest to expire first. */
  async usable(userId: number, creditIds?: number[]) {
    await this.expireDue();
    const rows = await this.prisma.shiftCredit.findMany({
      where: {
        userId,
        status: CreditStatus.AVAILABLE,
        expiresAt: { gt: new Date() },
        ...(creditIds && { id: { in: creditIds } }),
      },
      select: creditSelect,
      orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => this.toView(r)).filter((c) => c.availableHours > 0);
  }

  /** Admin: credit totals for every active employee. */
  async overview() {
    await this.expireDue();
    const users = await this.prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        position: true,
        shiftCredits: { select: creditSelect },
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
    const now = new Date();
    return users.map(({ shiftCredits, ...u }) => {
      const credits = shiftCredits.map((c) => this.toView(c, now));
      return {
        ...u,
        availableHours: credits.reduce((s, c) => s + c.availableHours, 0),
        reservedHours: credits.filter((c) => c.status !== CreditStatus.CANCELLED).reduce((s, c) => s + c.reservedHours, 0),
        usedHours: credits.reduce((s, c) => s + c.usedHours, 0),
        expiringSoonHours: credits.filter((c) => c.expiringSoon).reduce((s, c) => s + c.availableHours, 0),
        creditCount: credits.length,
      };
    });
  }

  async forUser(userId: number) {
    return (await this.summary(userId)).credits;
  }

  async transactions(creditId: number) {
    const rows = await this.prisma.balanceTransaction.findMany({
      where: { creditId },
      select: {
        id: true,
        type: true,
        amount: true,
        note: true,
        createdAt: true,
        leaveRequestId: true,
        shiftChangeRequestId: true,
        actor: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
  }

  /** Approved Shift Change request: the credit is created and becomes Available. */
  async issue(tx: Tx, request: { id: number; userId: number; hours: Prisma.Decimal; workDate: Date }, actorId: number) {
    const issuedAt = new Date();
    const credit = await tx.shiftCredit.create({
      data: {
        userId: request.userId,
        shiftChangeRequestId: request.id,
        hours: request.hours,
        status: CreditStatus.AVAILABLE,
        issuedAt,
        expiresAt: this.expiryFor(request.workDate.toISOString().slice(0, 10)),
      },
    });
    await tx.balanceTransaction.create({
      data: {
        userId: request.userId,
        type: TransactionType.ISSUE,
        amount: request.hours,
        creditId: credit.id,
        shiftChangeRequestId: request.id,
        actorId,
        note: 'Shift Change request approved',
      },
    });
    return credit;
  }

  /**
   * Holds `hours` for a pending Shift Change Leave request, taking the soonest-expiring credits first.
   * With `creditIds`, only those credits are used.
   */
  async reserveForLeave(
    tx: Tx,
    args: { userId: number; hours: number; leaveRequestId: number; actorId: number; creditIds?: number[] },
  ) {
    const usable = await this.usable(args.userId, args.creditIds);
    const total = usable.reduce((s, c) => s + c.availableHours, 0);
    if (total < args.hours) {
      throw new BadRequestException(
        `Not enough Shift Change credits: ${args.hours} hour(s) needed, ${total} available${args.creditIds ? ' in the selected credits' : ''}`,
      );
    }
    let need = args.hours;
    for (const c of usable) {
      if (need <= 0) break;
      const take = Math.min(need, c.availableHours);
      const changed = await tx.$executeRaw`
        UPDATE "ShiftCredit"
        SET "reservedHours" = "reservedHours" + ${take}, "updatedAt" = now()
        WHERE id = ${c.id} AND "userId" = ${args.userId} AND status = 'AVAILABLE' AND "expiresAt" > now()
          AND hours - "reservedHours" - "usedHours" >= ${take}`;
      if (changed !== 1) throw new ConflictException('Your Shift Change Credits changed while submitting. Please try again.');
      await tx.shiftCreditUsage.create({ data: { creditId: c.id, leaveRequestId: args.leaveRequestId, hours: take } });
      await tx.balanceTransaction.create({
        data: {
          userId: args.userId,
          type: TransactionType.RESERVE,
          amount: -take,
          creditId: c.id,
          leaveRequestId: args.leaveRequestId,
          actorId: args.actorId,
        },
      });
      await this.refreshStatus(tx, c.id);
      need -= take;
    }
  }

  /** Pending request rejected or cancelled: hours go back, unless the credit has expired meanwhile. */
  async releaseForLeave(tx: Tx, leaveRequestId: number, actorId: number, note: string) {
    for (const u of await this.usages(tx, leaveRequestId)) {
      const hours = Number(u.hours);
      await tx.$executeRaw`
        UPDATE "ShiftCredit" SET "reservedHours" = "reservedHours" - ${hours}, "updatedAt" = now()
        WHERE id = ${u.creditId}`;
      await this.writeBack(tx, u, hours, TransactionType.RELEASE, leaveRequestId, actorId, note);
    }
  }

  /** Leave approved: held hours become used. A credit that expired while reserved is still used (agreed rule). */
  async consumeForLeave(tx: Tx, leaveRequestId: number, actorId: number) {
    for (const u of await this.usages(tx, leaveRequestId)) {
      const hours = Number(u.hours);
      await tx.$executeRaw`
        UPDATE "ShiftCredit"
        SET "reservedHours" = "reservedHours" - ${hours}, "usedHours" = "usedHours" + ${hours}, "updatedAt" = now()
        WHERE id = ${u.creditId}`;
      await tx.balanceTransaction.create({
        data: {
          userId: u.credit.userId,
          type: TransactionType.CONSUME,
          amount: 0,
          creditId: u.creditId,
          leaveRequestId,
          actorId,
          note: `${hours} hour(s) used`,
        },
      });
      await this.refreshStatus(tx, u.creditId);
    }
  }

  /** Approved leave cancelled by a supervisor: hours come back only if the credit is still valid. */
  async restoreForLeave(tx: Tx, leaveRequestId: number, actorId: number, note: string) {
    for (const u of await this.usages(tx, leaveRequestId)) {
      const hours = Number(u.hours);
      await tx.$executeRaw`
        UPDATE "ShiftCredit" SET "usedHours" = "usedHours" - ${hours}, "updatedAt" = now()
        WHERE id = ${u.creditId}`;
      await this.writeBack(tx, u, hours, TransactionType.RESTORE, leaveRequestId, actorId, note);
    }
  }

  /** Admin: invalidate a credit (for example, recorded by mistake). Not allowed while hours are reserved. */
  async cancelCredit(admin: AuthUser, creditId: number, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      const c = await tx.shiftCredit.findUnique({ where: { id: creditId } });
      if (!c) throw new NotFoundException('Shift Change Credit not found');
      if (c.status === CreditStatus.CANCELLED) throw new BadRequestException('This Shift Change Credit is already cancelled');
      if (Number(c.reservedHours) > 0) {
        throw new BadRequestException('This Shift Change Credit is held by a pending leave request. Resolve that request first.');
      }
      const live = c.expiresAt > new Date();
      const remaining = live ? Number(c.hours) - Number(c.usedHours) : 0;
      await tx.shiftCredit.update({ where: { id: creditId }, data: { status: CreditStatus.CANCELLED } });
      await tx.balanceTransaction.create({
        data: {
          userId: c.userId,
          type: TransactionType.ADJUST,
          amount: -remaining,
          creditId,
          actorId: admin.id,
          note: `Cancelled: ${reason}`,
        },
      });
      await this.audit.log(
        {
          actorId: admin.id,
          action: 'SHIFT_CREDIT_CANCELLED',
          entityType: 'ShiftCredit',
          entityId: creditId,
          details: { userId: c.userId, hoursWrittenOff: remaining, reason },
        },
        tx,
      );
    });
  }

  // ------------------------------------------------------------------------------------------

  private usages(tx: Tx, leaveRequestId: number) {
    return tx.shiftCreditUsage.findMany({
      where: { leaveRequestId },
      select: { creditId: true, hours: true, credit: { select: { userId: true } } },
    });
  }

  /** Writes RELEASE/RESTORE, plus an EXPIRE row when the credit is no longer valid, then refreshes the status. */
  private async writeBack(
    tx: Tx,
    u: { creditId: number; credit: { userId: number } },
    hours: number,
    type: TransactionType,
    leaveRequestId: number,
    actorId: number,
    note: string,
  ) {
    const credit = await tx.shiftCredit.findUniqueOrThrow({ where: { id: u.creditId } });
    await tx.balanceTransaction.create({
      data: { userId: u.credit.userId, type, amount: hours, creditId: u.creditId, leaveRequestId, actorId, note },
    });
    if (credit.expiresAt <= new Date() || credit.status === CreditStatus.CANCELLED) {
      await tx.balanceTransaction.create({
        data: {
          userId: u.credit.userId,
          type: TransactionType.EXPIRE,
          amount: -hours,
          creditId: u.creditId,
          leaveRequestId,
          note: credit.status === CreditStatus.CANCELLED ? 'Credit was cancelled' : 'Credit had already expired',
        },
      });
    }
    await this.refreshStatus(tx, u.creditId);
  }

  private statusFor(c: { hours: Prisma.Decimal; reservedHours: Prisma.Decimal; usedHours: Prisma.Decimal; expiresAt: Date; status: CreditStatus }) {
    if (c.status === CreditStatus.CANCELLED) return CreditStatus.CANCELLED;
    const hours = Number(c.hours);
    const reserved = Number(c.reservedHours);
    const used = Number(c.usedHours);
    const expired = c.expiresAt <= new Date();
    if (used >= hours) return CreditStatus.USED;
    if (reserved > 0 && (expired || hours - reserved - used <= 0)) return CreditStatus.RESERVED;
    if (expired) return CreditStatus.EXPIRED;
    return CreditStatus.AVAILABLE;
  }

  private async refreshStatus(tx: Tx, creditId: number) {
    const c = await tx.shiftCredit.findUniqueOrThrow({ where: { id: creditId } });
    const next = this.statusFor(c);
    if (next !== c.status) await tx.shiftCredit.update({ where: { id: creditId }, data: { status: next } });
  }

  /** Today in the company time zone; used by Shift Change request validation. */
  today() {
    return todayIn(this.timeZone);
  }
}
