import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { todayIn } from '../common/today.js';
import { RequestStatus, Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ShiftChangeService } from '../shift/shift-change.service.js';
import { ShiftCreditService } from '../shift/shift-credit.service.js';
import { LeaveBalanceService } from './leave-balance.service.js';
import { formatDate, parseDate } from './leave-calendar.js';
import { leaveRequestSelect, LeaveRequestsService, toLeaveView } from './leave-requests.service.js';

const RECENT_DAYS = 30;

/** Employee dashboard (proposal section 9), with extras for supervisors and administrators. */
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balances: LeaveBalanceService,
    private readonly credits: ShiftCreditService,
    private readonly leave: LeaveRequestsService,
    private readonly shifts: ShiftChangeService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Get()
  async get(@CurrentUser() user: AuthUser) {
    const year = this.balances.currentYear();
    const since = new Date(Date.now() - RECENT_DAYS * 86_400_000);
    const [balances, credits, myLeave, myShift] = await Promise.all([
      this.balances.forUser(user.id, year),
      this.credits.summary(user.id),
      this.leave.listMine(user),
      this.shifts.listMine(user),
    ]);
    const decided = (r: { status: RequestStatus; createdAt: Date; reviewedAt: Date | null; cancelledAt: Date | null }) =>
      r.status !== RequestStatus.PENDING && (r.reviewedAt ?? r.cancelledAt ?? r.createdAt) >= since;

    const dashboard = {
      year,
      balances,
      credits: { ...credits, credits: undefined },
      pending: { leave: myLeave.filter((r) => r.status === RequestStatus.PENDING), shift: myShift.filter((r) => r.status === RequestStatus.PENDING) },
      recent: { leave: myLeave.filter(decided).slice(0, 5), shift: myShift.filter(decided).slice(0, 5) },
      team: null as null | Awaited<ReturnType<DashboardController['team']>>,
    };
    if (user.role === Role.SUPERVISOR || user.role === Role.ADMIN) dashboard.team = await this.team(user);
    return dashboard;
  }

  /** Requests waiting for me and my team's approved leave over the next two weeks. */
  private async team(user: AuthUser) {
    const today = todayIn(this.config.get('APP_TIMEZONE', { infer: true }));
    const in14 = formatDate(new Date(parseDate(today).getTime() + 14 * 86_400_000));
    const teamWhere = { user: { supervisorId: user.id }, userId: { not: user.id } };
    const [pendingLeave, pendingShift, upcoming] = await Promise.all([
      this.prisma.leaveRequest.count({ where: { ...teamWhere, status: RequestStatus.PENDING } }),
      this.prisma.shiftChangeRequest.count({ where: { ...teamWhere, status: RequestStatus.PENDING } }),
      this.prisma.leaveRequest.findMany({
        where: { ...teamWhere, status: RequestStatus.APPROVED, endDate: { gte: parseDate(today) }, startDate: { lte: parseDate(in14) } },
        select: leaveRequestSelect,
        orderBy: { startDate: 'asc' },
        take: 20,
      }),
    ]);
    return { pendingApprovals: pendingLeave + pendingShift, upcoming: upcoming.map(toLeaveView) };
  }
}
