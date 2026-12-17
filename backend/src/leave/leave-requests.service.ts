import { randomUUID } from 'node:crypto';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { todayIn } from '../common/today.js';
import type { Env } from '../config/env.js';
import { LeaveCategory, Prisma, RequestStatus, TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { detectAllowedType, MAX_ATTACHMENT_BYTES } from '../storage/file-type.js';
import { StorageService } from '../storage/storage.service.js';
import { AccessService } from '../users/access.service.js';
import { NotificationService } from '../mail/notification.service.js';
import { ShiftCreditService } from '../shift/shift-credit.service.js';
import { LeaveBalanceService } from './leave-balance.service.js';
import { countLeaveDays, type DayCountResult, formatDate, LeaveDateError, parseDate } from './leave-calendar.js';
import type { CancelInput, LeaveRequestInput } from './leave.schemas.js';

export type UploadedFile = { buffer: Buffer; originalname: string; size: number };

export const leaveRequestSelect = {
  id: true,
  status: true,
  startDate: true,
  endDate: true,
  startPortion: true,
  endPortion: true,
  totalDays: true,
  hours: true,
  reason: true,
  reviewedAt: true,
  reviewNote: true,
  cancelledAt: true,
  cancelReason: true,
  createdAt: true,
  updatedAt: true,
  userId: true,
  user: { select: { id: true, firstName: true, lastName: true, position: true, supervisorId: true } },
  leaveType: { select: { id: true, code: true, name: true, category: true } },
  reviewer: { select: { id: true, firstName: true, lastName: true } },
  cancelledBy: { select: { id: true, firstName: true, lastName: true } },
  yearSplits: { select: { year: true, days: true }, orderBy: { year: 'asc' } },
  attachments: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true } },
  creditUsages: {
    select: { hours: true, credit: { select: { id: true, expiresAt: true, shiftChangeRequest: { select: { workDate: true } } } } },
    orderBy: { creditId: 'asc' },
  },
} satisfies Prisma.LeaveRequestSelect;

type LeaveRequestRow = Prisma.LeaveRequestGetPayload<{ select: typeof leaveRequestSelect }>;

/** Dates as 'YYYY-MM-DD' and decimals as numbers, ready for the browser. */
export const toLeaveView = (r: LeaveRequestRow) => ({
  ...r,
  startDate: formatDate(r.startDate),
  endDate: formatDate(r.endDate),
  totalDays: Number(r.totalDays),
  hours: r.hours === null ? null : Number(r.hours),
  yearSplits: r.yearSplits.map((s) => ({ year: s.year, days: Number(s.days) })),
  creditUsages: r.creditUsages.map((u) => ({
    creditId: u.credit.id,
    hours: Number(u.hours),
    workDate: formatDate(u.credit.shiftChangeRequest.workDate),
    validUntil: formatDate(new Date(u.credit.expiresAt.getTime() - 1)),
  })),
});

const ACTIVE_STATUSES: RequestStatus[] = [RequestStatus.PENDING, RequestStatus.APPROVED];

@Injectable()
export class LeaveRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balances: LeaveBalanceService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly access: AccessService,
    private readonly config: ConfigService<Env, true>,
    private readonly credits: ShiftCreditService,
    private readonly notify: NotificationService,
  ) {}

  leaveTypes() {
    return this.prisma.leaveType.findMany({
      where: { isActive: true },
      select: {
        id: true,
        code: true,
        name: true,
        category: true,
        maxDaysPerYear: true,
        requiresReason: true,
        allowsAttachment: true,
        attachmentRequiredOver: true,
        parentId: true,
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  /** Day count and balance check without saving: drives the live summary in the request form. */
  async preview(user: AuthUser, input: LeaveRequestInput) {
    const { type, count, hours, creditHours } = await this.validate(user, input, false);
    if (type.category === LeaveCategory.SHIFT_CHANGE) {
      const hoursNeeded = creditHours;
      const usable = await this.credits.usable(user.id);
      const selected = input.creditIds ? usable.filter((c) => input.creditIds!.includes(c.id)) : usable;
      const availableHours = selected.reduce((s, c) => s + c.availableHours, 0);
      return {
        totalDays: count.totalDays,
        hours,
        days: count.days,
        years: [],
        attachmentRequired: false,
        credits: { hoursPerDay: this.credits.hoursPerDay, hoursNeeded, availableHours, enough: availableHours >= hoursNeeded },
      };
    }
    const years = Object.keys(count.byYear).map(Number);
    const balances = await Promise.all(
      years.map(async (year) => {
        const list = await this.balances.forUser(user.id, year);
        const b = list.find((e) => e.leaveType.id === type.id);
        const available = b?.availableDays ?? 0;
        return { year, days: count.byYear[year], available, enough: available >= count.byYear[year] };
      }),
    );
    return {
      totalDays: count.totalDays,
      hours: null,
      days: count.days,
      years: balances,
      attachmentRequired: this.attachmentRequired(type, count.totalDays),
    };
  }

  async create(user: AuthUser, input: LeaveRequestInput, file?: UploadedFile) {
    const { type, count, hours, creditHours } = await this.validate(user, input, true);

    if (this.attachmentRequired(type, count.totalDays) && !file) {
      throw new BadRequestException(
        `${type.name} of ${Number(type.attachmentRequiredOver)} days or more needs a supporting document`,
      );
    }

    // Store the file first; remove it again if the database work fails.
    let stored: { key: string; mime: string } | undefined;
    if (file) {
      if (!type.allowsAttachment) throw new BadRequestException(`${type.name} does not take attachments`);
      if (file.size > MAX_ATTACHMENT_BYTES) throw new BadRequestException('The file is larger than 5 MB');
      const detected = detectAllowedType(file.buffer);
      if (!detected) throw new BadRequestException('Only PNG, JPEG or PDF files are accepted');
      const key = `leave/${input.startDate.slice(0, 4)}/${randomUUID()}.${detected.ext}`;
      await this.storage.put(key, file.buffer, detected.mime);
      stored = { key, mime: detected.mime };
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const request = await tx.leaveRequest.create({
          data: {
            userId: user.id,
            leaveTypeId: type.id,
            startDate: parseDate(input.startDate),
            endDate: parseDate(input.endDate),
            startPortion: input.startPortion,
            endPortion: input.startDate === input.endDate ? input.startPortion : input.endPortion,
            totalDays: count.totalDays,
            hours,
            reason: input.reason ?? null,
          },
        });

        if (type.category === LeaveCategory.SHIFT_CHANGE) {
          await this.credits.reserveForLeave(tx, {
            userId: user.id,
            hours: creditHours,
            leaveRequestId: request.id,
            actorId: user.id,
            creditIds: input.creditIds,
          });
        }

        for (const [yearKey, days] of Object.entries(type.category === LeaveCategory.SHIFT_CHANGE ? {} : count.byYear)) {
          const year = Number(yearKey);
          await this.balances.ensureYear(user.id, year, tx);
          const entitlement = await tx.leaveEntitlement.findUniqueOrThrow({
            where: { userId_leaveTypeId_year: { userId: user.id, leaveTypeId: type.id, year } },
          });
          if (!(await this.balances.reserve(tx, entitlement.id, days))) {
            const available =
              Number(entitlement.allocatedDays) - Number(entitlement.reservedDays) - Number(entitlement.usedDays);
            throw new BadRequestException(
              `Not enough ${type.name} for ${year}: ${days} day(s) requested, ${available} available`,
            );
          }
          await tx.leaveRequestYearSplit.create({
            data: { leaveRequestId: request.id, entitlementId: entitlement.id, year, days },
          });
          await tx.balanceTransaction.create({
            data: {
              userId: user.id,
              type: TransactionType.RESERVE,
              amount: -days,
              entitlementId: entitlement.id,
              leaveRequestId: request.id,
              actorId: user.id,
            },
          });
        }

        if (stored && file) {
          await tx.attachment.create({
            data: {
              leaveRequestId: request.id,
              storageKey: stored.key,
              originalName: file.originalname.slice(0, 200),
              mimeType: stored.mime,
              sizeBytes: file.size,
              uploadedById: user.id,
            },
          });
        }

        await this.audit.log(
          {
            actorId: user.id,
            action: 'LEAVE_REQUEST_SUBMITTED',
            entityType: 'LeaveRequest',
            entityId: request.id,
            details: {
              leaveType: type.code,
              startDate: input.startDate,
              endDate: input.endDate,
              totalDays: count.totalDays,
              ...(hours !== null && { hours }),
            },
          },
          tx,
        );
        return request;
      });
      await this.notify.leave('SUBMITTED', created.id);
      return this.get(user, created.id);
    } catch (err) {
      if (stored) await this.storage.delete(stored.key).catch(() => undefined);
      throw err;
    }
  }

  async listMine(user: AuthUser, status?: RequestStatus) {
    const rows = await this.prisma.leaveRequest.findMany({
      where: { userId: user.id, ...(status && { status }) },
      select: leaveRequestSelect,
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map(toLeaveView);
  }

  /** Who sees everyone on the Home leave calendar; everybody else sees themselves and their own team. */
  private seesEveryCalendar(actor: AuthUser) {
    return actor.role === 'ADMIN' || actor.role === 'CEO';
  }

  /** People whose leave calendar `actor` may open: themselves, plus everyone (admin, CEO) or their own team. */
  async calendarPeople(actor: AuthUser) {
    return this.prisma.user.findMany({
      where: this.seesEveryCalendar(actor)
        ? { isActive: true }
        : { isActive: true, OR: [{ id: actor.id }, { supervisorId: actor.id }] },
      select: { id: true, firstName: true, lastName: true, position: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
  }

  /**
   * Another person's leave for the Home calendar: dates, type and status only.
   * Reasons, notes and attachments stay on the request itself.
   */
  async calendarFor(actor: AuthUser, userId: number) {
    if (userId !== actor.id && !this.seesEveryCalendar(actor)) {
      const employee = await this.prisma.user.findUnique({ where: { id: userId }, select: { supervisorId: true } });
      if (!employee || employee.supervisorId !== actor.id) {
        throw new ForbiddenException('You do not have access to this employee');
      }
    }
    const rows = await this.prisma.leaveRequest.findMany({
      where: { userId },
      select: leaveRequestSelect,
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map(toLeaveView).map((r) =>
      userId === actor.id ? r : { ...r, reason: null, reviewNote: null, cancelReason: null, attachments: [] },
    );
  }

  /** The employee, their assigned supervisor and administrators can open a request. */
  async get(actor: AuthUser, id: number) {
    const row = await this.prisma.leaveRequest.findUnique({ where: { id }, select: leaveRequestSelect });
    if (!row) throw new NotFoundException('Request not found');
    await this.access.assertCanView(actor, row.userId);
    return toLeaveView(row);
  }

  /** Employees cancel their own pending requests; the reserved days are released. */
  async cancelOwnPending(user: AuthUser, id: number, input: CancelInput) {
    await this.prisma.$transaction(async (tx) => {
      const request = await tx.leaveRequest.findUnique({
        where: { id },
        select: { userId: true, status: true, yearSplits: { select: { entitlementId: true, days: true } } },
      });
      if (!request) throw new NotFoundException('Request not found');
      if (request.userId !== user.id) throw new ForbiddenException('You can only cancel your own requests');

      // The status condition makes a double click or a race with an approval safe.
      const updated = await tx.leaveRequest.updateMany({
        where: { id, status: RequestStatus.PENDING },
        data: {
          status: RequestStatus.CANCELLED,
          cancelledById: user.id,
          cancelledAt: new Date(),
          cancelReason: input.reason || null,
        },
      });
      if (updated.count === 0) throw new BadRequestException('Only pending requests can be cancelled');

      for (const split of request.yearSplits) {
        const days = Number(split.days);
        await this.balances.release(tx, split.entitlementId, days);
        await tx.balanceTransaction.create({
          data: {
            userId: user.id,
            type: TransactionType.RELEASE,
            amount: days,
            entitlementId: split.entitlementId,
            leaveRequestId: id,
            actorId: user.id,
            note: 'Cancelled by employee',
          },
        });
      }
      await this.credits.releaseForLeave(tx, id, user.id, 'Cancelled by employee');
      await this.audit.log(
        {
          actorId: user.id,
          action: 'LEAVE_REQUEST_CANCELLED',
          entityType: 'LeaveRequest',
          entityId: id,
          details: { by: 'employee', reason: input.reason ?? null },
        },
        tx,
      );
    });
    await this.notify.leave('CANCELLED_BY_EMPLOYEE', id);
    return this.get(user, id);
  }

  // ---------------------------------------------------------------- supervisor actions (Stage 5)

  /** Requests from the supervisor's direct reports. Pending ones first, oldest first; then the rest, newest first. */
  async teamRequests(actor: AuthUser, status?: RequestStatus) {
    const rows = await this.prisma.leaveRequest.findMany({
      where: { user: { supervisorId: actor.id }, userId: { not: actor.id }, ...(status && { status }) },
      select: leaveRequestSelect,
      orderBy: status === RequestStatus.PENDING ? [{ createdAt: 'asc' }] : [{ startDate: 'desc' }, { id: 'desc' }],
      take: 500,
    });
    return rows.map(toLeaveView);
  }

  /** The assigned supervisor approves: reserved days (or credit hours) become used. */
  async approve(actor: AuthUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const request = await this.lockForReview(tx, actor, id);
      const updated = await tx.leaveRequest.updateMany({
        where: { id, status: RequestStatus.PENDING },
        data: { status: RequestStatus.APPROVED, reviewerId: actor.id, reviewedAt: new Date() },
      });
      if (updated.count === 0) throw new BadRequestException('Only pending requests can be approved');
      for (const split of request.yearSplits) {
        const days = Number(split.days);
        await this.balances.consume(tx, split.entitlementId, days);
        await tx.balanceTransaction.create({
          data: {
            userId: request.userId,
            type: TransactionType.CONSUME,
            amount: 0,
            entitlementId: split.entitlementId,
            leaveRequestId: id,
            actorId: actor.id,
            note: `${days} day(s) used`,
          },
        });
      }
      await this.credits.consumeForLeave(tx, id, actor.id);
      await this.audit.log(
        { actorId: actor.id, action: 'LEAVE_REQUEST_APPROVED', entityType: 'LeaveRequest', entityId: id },
        tx,
      );
    });
    await this.notify.leave('APPROVED', id);
    return this.get(actor, id);
  }

  /** The assigned supervisor rejects with a reason: the reserved days (or credit hours) are released. */
  async reject(actor: AuthUser, id: number, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      const request = await this.lockForReview(tx, actor, id);
      const updated = await tx.leaveRequest.updateMany({
        where: { id, status: RequestStatus.PENDING },
        data: { status: RequestStatus.REJECTED, reviewerId: actor.id, reviewedAt: new Date(), reviewNote: reason },
      });
      if (updated.count === 0) throw new BadRequestException('Only pending requests can be rejected');
      for (const split of request.yearSplits) {
        const days = Number(split.days);
        await this.balances.release(tx, split.entitlementId, days);
        await tx.balanceTransaction.create({
          data: {
            userId: request.userId,
            type: TransactionType.RELEASE,
            amount: days,
            entitlementId: split.entitlementId,
            leaveRequestId: id,
            actorId: actor.id,
            note: 'Rejected by supervisor',
          },
        });
      }
      await this.credits.releaseForLeave(tx, id, actor.id, 'Rejected by supervisor');
      await this.audit.log(
        { actorId: actor.id, action: 'LEAVE_REQUEST_REJECTED', entityType: 'LeaveRequest', entityId: id, details: { reason } },
        tx,
      );
    });
    await this.notify.leave('REJECTED', id);
    return this.get(actor, id);
  }

  /** The assigned supervisor cancels an approved request: used days come back; credits only if still valid. */
  async cancelApproved(actor: AuthUser, id: number, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      const request = await this.lockForReview(tx, actor, id);
      const updated = await tx.leaveRequest.updateMany({
        where: { id, status: RequestStatus.APPROVED },
        data: { status: RequestStatus.CANCELLED, cancelledById: actor.id, cancelledAt: new Date(), cancelReason: reason },
      });
      if (updated.count === 0) throw new BadRequestException('Only approved requests can be cancelled by a supervisor');
      for (const split of request.yearSplits) {
        const days = Number(split.days);
        await this.balances.restore(tx, split.entitlementId, days);
        await tx.balanceTransaction.create({
          data: {
            userId: request.userId,
            type: TransactionType.RESTORE,
            amount: days,
            entitlementId: split.entitlementId,
            leaveRequestId: id,
            actorId: actor.id,
            note: 'Approved request cancelled by supervisor',
          },
        });
      }
      await this.credits.restoreForLeave(tx, id, actor.id, 'Approved request cancelled by supervisor');
      await this.audit.log(
        {
          actorId: actor.id,
          action: 'LEAVE_REQUEST_CANCELLED',
          entityType: 'LeaveRequest',
          entityId: id,
          details: { by: 'supervisor', reason },
        },
        tx,
      );
    });
    await this.notify.leave('CANCELLED_BY_SUPERVISOR', id);
    return this.get(actor, id);
  }

  /** Loads the request and checks the actor is the employee's assigned supervisor (never the employee). */
  private async lockForReview(tx: Prisma.TransactionClient, actor: AuthUser, id: number) {
    const request = await tx.leaveRequest.findUnique({
      where: { id },
      select: { userId: true, yearSplits: { select: { entitlementId: true, days: true } } },
    });
    if (!request) throw new NotFoundException('Request not found');
    await this.access.assertSupervisorOf(actor, request.userId);
    return request;
  }

  async attachment(actor: AuthUser, requestId: number, attachmentId: number) {
    const att = await this.prisma.attachment.findFirst({
      where: { id: attachmentId, leaveRequestId: requestId },
      select: { storageKey: true, originalName: true, mimeType: true, leaveRequest: { select: { userId: true } } },
    });
    if (!att?.leaveRequest) throw new NotFoundException('File not found');
    await this.access.assertCanView(actor, att.leaveRequest.userId);
    return { stream: await this.storage.get(att.storageKey), name: att.originalName, mime: att.mimeType };
  }

  // ------------------------------------------------------------------------------------------

  private attachmentRequired(type: { attachmentRequiredOver: Prisma.Decimal | null }, totalDays: number) {
    return type.attachmentRequiredOver !== null && totalDays >= Number(type.attachmentRequiredOver);
  }

  private async validate(user: AuthUser, input: LeaveRequestInput, strict: boolean) {
    const type = await this.prisma.leaveType.findUnique({ where: { id: input.leaveTypeId } });
    if (!type || !type.isActive) throw new BadRequestException('Unknown leave type');
    if (strict && type.requiresReason && !input.reason) {
      throw new BadRequestException(`A reason is required for ${type.name}`);
    }

    // Day type HOURS: part of a single day, Shift Change Leave only, paid in credit hours.
    const hoursPerDay = this.credits.hoursPerDay;
    const hourly = input.startPortion === 'HOURS';
    if (hourly) {
      if (type.category !== LeaveCategory.SHIFT_CHANGE) {
        throw new BadRequestException('Leave by the hour is only available for Shift Change Leave');
      }
      if (input.startDate !== input.endDate) throw new BadRequestException('Leave by the hour is for a single day only');
      if (input.hours === undefined) throw new BadRequestException('Enter how many hours of leave you need');
      if (input.hours >= hoursPerDay) {
        throw new BadRequestException(`For ${hoursPerDay} hours or more, choose Full day instead`);
      }
    }
    const hours = hourly ? input.hours! : null;

    const profile = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { startDate: true } });
    if (input.startDate < formatDate(profile.startDate)) {
      throw new BadRequestException('Leave cannot start before your employment start date');
    }

    const holidays = await this.prisma.holiday.findMany({
      where: { date: { gte: parseDate(input.startDate), lte: parseDate(input.endDate) } },
      select: { date: true },
    });
    let count: DayCountResult;
    try {
      count = countLeaveDays({
        ...input,
        holidays: new Set(holidays.map((h) => formatDate(h.date))),
      });
    } catch (err) {
      if (err instanceof LeaveDateError) throw new BadRequestException(err.message);
      throw err;
    }

    await this.assertNoOverlap(user.id, input, hours);

    // Requests far in the past are almost always typos.
    const today = todayIn(this.config.get('APP_TIMEZONE', { infer: true }));
    if (Number(input.startDate.slice(0, 4)) < Number(today.slice(0, 4)) - 1) {
      throw new BadRequestException('The start date is too far in the past');
    }
    const creditHours = hours ?? count.totalDays * hoursPerDay;
    return { type, count, hours, creditHours };
  }

  /**
   * No two pending/approved requests may cover the same part of a day. Single-day partial requests
   * (morning, afternoon, hours) can share a date: two different halves, or hours that together with the
   * rest of that day's requests fit in one working day (SHIFT_HOURS_PER_DAY).
   */
  private async assertNoOverlap(userId: number, input: LeaveRequestInput, hours: number | null) {
    const existing = await this.prisma.leaveRequest.findMany({
      where: {
        userId,
        status: { in: ACTIVE_STATUSES },
        startDate: { lte: parseDate(input.endDate) },
        endDate: { gte: parseDate(input.startDate) },
      },
      select: { startDate: true, endDate: true, startPortion: true, hours: true },
    });
    if (existing.length === 0) return;

    const hoursPerDay = this.credits.hoursPerDay;
    const shareOf = (portion: string, h: number | null) =>
      portion === 'HOURS' ? (h ?? 0) : portion === 'FULL_DAY' ? hoursPerDay : hoursPerDay / 2;
    const single = input.startDate === input.endDate;
    const partial = single && input.startPortion !== 'FULL_DAY';
    let usedHours = 0;
    for (const e of existing) {
      const eSingle = e.startDate.getTime() === e.endDate.getTime();
      const samePartialDay = partial && eSingle && formatDate(e.startDate) === input.startDate && e.startPortion !== 'FULL_DAY';
      const sameHalf = e.startPortion === input.startPortion && input.startPortion !== 'HOURS';
      if (!samePartialDay || sameHalf) {
        throw new BadRequestException(
          `You already have a request covering ${formatDate(e.startDate)}${eSingle ? '' : ` to ${formatDate(e.endDate)}`}`,
        );
      }
      usedHours += shareOf(e.startPortion, e.hours === null ? null : Number(e.hours));
    }
    if (usedHours + shareOf(input.startPortion, hours) > hoursPerDay) {
      const left = Math.max(0, hoursPerDay - usedHours);
      throw new BadRequestException(
        `You already have ${usedHours} hours of leave on ${input.startDate}; only ${left} hours of that day are left`,
      );
    }
  }
}
