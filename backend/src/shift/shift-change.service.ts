import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { Prisma, RequestStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationService } from '../mail/notification.service.js';
import { AccessService } from '../users/access.service.js';
import { ShiftCreditService } from './shift-credit.service.js';
import type { RejectInput, ShiftChangeInput } from './shift.schemas.js';

const shiftSelect = {
  id: true,
  status: true,
  workDate: true,
  hours: true,
  details: true,
  reviewedAt: true,
  reviewNote: true,
  cancelledAt: true,
  cancelReason: true,
  createdAt: true,
  userId: true,
  user: { select: { id: true, firstName: true, lastName: true, position: true, supervisorId: true } },
  reviewer: { select: { id: true, firstName: true, lastName: true } },
  cancelledBy: { select: { id: true, firstName: true, lastName: true } },
  credit: { select: { id: true, status: true, expiresAt: true } },
} satisfies Prisma.ShiftChangeRequestSelect;

type ShiftRow = Prisma.ShiftChangeRequestGetPayload<{ select: typeof shiftSelect }>;

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Shift Change credit requests (proposal 7.1 and 7.2): extra hours worked, approved by the supervisor. */
@Injectable()
export class ShiftChangeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: ShiftCreditService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly notify: NotificationService,
  ) {}

  private toView(r: ShiftRow) {
    return {
      ...r,
      workDate: day(r.workDate),
      hours: Number(r.hours),
      credit: r.credit && {
        ...r.credit,
        validUntil: day(new Date(r.credit.expiresAt.getTime() - 1)),
      },
    };
  }

  async create(user: AuthUser, input: ShiftChangeInput) {
    const today = this.credits.today();
    if (input.workDate > today) throw new BadRequestException('You can only claim hours you have already worked');
    if (this.credits.lastValidDayFor(input.workDate) < today) {
      // The credit counts from the work date, so it would already have expired.
      throw new BadRequestException(`Hours worked on ${input.workDate} can no longer be claimed: the Shift Change Credit would already have expired`);
    }
    const profile = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { startDate: true } });
    if (input.workDate < day(profile.startDate)) {
      throw new BadRequestException('The work date is before your employment start date');
    }
    const duplicate = await this.prisma.shiftChangeRequest.findFirst({
      where: {
        userId: user.id,
        workDate: new Date(`${input.workDate}T00:00:00Z`),
        status: { in: [RequestStatus.PENDING, RequestStatus.APPROVED] },
      },
      select: { id: true },
    });
    if (duplicate) throw new BadRequestException(`You already have a Shift Change request for ${input.workDate}`);

    const created = await this.prisma.$transaction(async (tx) => {
      const r = await tx.shiftChangeRequest.create({
        data: {
          userId: user.id,
          workDate: new Date(`${input.workDate}T00:00:00Z`),
          hours: input.hours,
          details: input.details ?? null,
        },
      });
      await this.audit.log(
        {
          actorId: user.id,
          action: 'SHIFT_CHANGE_SUBMITTED',
          entityType: 'ShiftChangeRequest',
          entityId: r.id,
          details: { workDate: input.workDate, hours: input.hours },
        },
        tx,
      );
      return r;
    });
    await this.notify.shiftChange('SUBMITTED', created.id);
    return this.get(user, created.id);
  }

  async listMine(user: AuthUser, status?: RequestStatus) {
    const rows = await this.prisma.shiftChangeRequest.findMany({
      where: { userId: user.id, ...(status && { status }) },
      select: shiftSelect,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.toView(r));
  }

  /** Pending requests from the employees assigned to this supervisor (the approval screen comes in Stage 5). */
  async teamPending(actor: AuthUser) {
    const rows = await this.prisma.shiftChangeRequest.findMany({
      where: { status: RequestStatus.PENDING, user: { supervisorId: actor.id }, userId: { not: actor.id } },
      select: shiftSelect,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => this.toView(r));
  }

  /** All Shift Change claims from the supervisor's direct reports. */
  async team(actor: AuthUser, status?: RequestStatus) {
    const rows = await this.prisma.shiftChangeRequest.findMany({
      where: { user: { supervisorId: actor.id }, userId: { not: actor.id }, ...(status && { status }) },
      select: shiftSelect,
      orderBy: status === RequestStatus.PENDING ? { createdAt: 'asc' } : [{ workDate: 'desc' }, { id: 'desc' }],
      take: 500,
    });
    return rows.map((r) => this.toView(r));
  }

  async get(actor: AuthUser, id: number) {
    const row = await this.prisma.shiftChangeRequest.findUnique({ where: { id }, select: shiftSelect });
    if (!row) throw new NotFoundException('Request not found');
    await this.access.assertCanView(actor, row.userId);
    return this.toView(row);
  }

  async cancelOwnPending(user: AuthUser, id: number, reason?: string) {
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.shiftChangeRequest.findUnique({ where: { id }, select: { userId: true } });
      if (!r) throw new NotFoundException('Request not found');
      if (r.userId !== user.id) throw new ForbiddenException('You can only cancel your own requests');
      const updated = await tx.shiftChangeRequest.updateMany({
        where: { id, status: RequestStatus.PENDING },
        data: { status: RequestStatus.CANCELLED, cancelledById: user.id, cancelledAt: new Date(), cancelReason: reason || null },
      });
      if (updated.count === 0) throw new BadRequestException('Only pending requests can be cancelled');
      await this.audit.log(
        { actorId: user.id, action: 'SHIFT_CHANGE_CANCELLED', entityType: 'ShiftChangeRequest', entityId: id, details: { by: 'employee', reason: reason ?? null } },
        tx,
      );
    });
    await this.notify.shiftChange('CANCELLED_BY_EMPLOYEE', id);
    return this.get(user, id);
  }

  /** The assigned supervisor approves: a credit is issued, valid for one month from the work date. */
  async approve(actor: AuthUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.shiftChangeRequest.findUnique({ where: { id }, select: { id: true, userId: true, hours: true, workDate: true } });
      if (!r) throw new NotFoundException('Request not found');
      await this.access.assertSupervisorOf(actor, r.userId);
      const updated = await tx.shiftChangeRequest.updateMany({
        where: { id, status: RequestStatus.PENDING },
        data: { status: RequestStatus.APPROVED, reviewerId: actor.id, reviewedAt: new Date() },
      });
      if (updated.count === 0) throw new BadRequestException('Only pending requests can be approved');
      const credit = await this.credits.issue(tx, r, actor.id);
      await this.audit.log(
        {
          actorId: actor.id,
          action: 'SHIFT_CHANGE_APPROVED',
          entityType: 'ShiftChangeRequest',
          entityId: id,
          details: { creditId: credit.id, hours: Number(r.hours), expiresAt: credit.expiresAt.toISOString() },
        },
        tx,
      );
    });
    await this.notify.shiftChange('APPROVED', id);
    return this.get(actor, id);
  }

  async reject(actor: AuthUser, id: number, input: RejectInput) {
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.shiftChangeRequest.findUnique({ where: { id }, select: { userId: true } });
      if (!r) throw new NotFoundException('Request not found');
      await this.access.assertSupervisorOf(actor, r.userId);
      const updated = await tx.shiftChangeRequest.updateMany({
        where: { id, status: RequestStatus.PENDING },
        data: { status: RequestStatus.REJECTED, reviewerId: actor.id, reviewedAt: new Date(), reviewNote: input.reason },
      });
      if (updated.count === 0) throw new BadRequestException('Only pending requests can be rejected');
      await this.audit.log(
        { actorId: actor.id, action: 'SHIFT_CHANGE_REJECTED', entityType: 'ShiftChangeRequest', entityId: id, details: { reason: input.reason } },
        tx,
      );
    });
    await this.notify.shiftChange('REJECTED', id);
    return this.get(actor, id);
  }
}
