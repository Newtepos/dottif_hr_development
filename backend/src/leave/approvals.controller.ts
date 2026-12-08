import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { IdPipe } from '../common/id.pipe.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Role } from '../generated/prisma/enums.js';
import { ShiftChangeService } from '../shift/shift-change.service.js';
import { ShiftCreditService } from '../shift/shift-credit.service.js';
import { type RejectInput, rejectSchema } from '../shift/shift.schemas.js';
import { AccessService } from '../users/access.service.js';
import { LeaveBalanceService } from './leave-balance.service.js';
import { LeaveRequestsService } from './leave-requests.service.js';
import { listMineSchema, yearQuerySchema } from './leave.schemas.js';

/**
 * Supervisor approval workflow (proposal section 8). Every action checks on the server that the actor is
 * the employee's assigned supervisor, and never the employee themself.
 */
@Controller()
export class ApprovalsController {
  constructor(
    private readonly leave: LeaveRequestsService,
    private readonly shifts: ShiftChangeService,
    private readonly balances: LeaveBalanceService,
    private readonly credits: ShiftCreditService,
    private readonly access: AccessService,
  ) {}

  /** Pending leave requests and Shift Change claims from my team. */
  @Roles(Role.SUPERVISOR, Role.ADMIN)
  @Get('approvals/pending')
  async pending(@CurrentUser() user: AuthUser) {
    const [leave, shift] = await Promise.all([
      this.leave.teamRequests(user, 'PENDING'),
      this.shifts.team(user, 'PENDING'),
    ]);
    return { leave, shift };
  }

  /** Team request history and leave schedule. */
  @Roles(Role.SUPERVISOR, Role.ADMIN)
  @Get('approvals/history')
  async history(@CurrentUser() user: AuthUser, @Query(new ZodValidationPipe(listMineSchema)) q: z.infer<typeof listMineSchema>) {
    const [leave, shift] = await Promise.all([this.leave.teamRequests(user, q.status), this.shifts.team(user, q.status)]);
    return { leave, shift };
  }

  /** An employee's balances and credits, for the supervisor reviewing their request. */
  @Get('team/:userId/summary')
  async summary(
    @CurrentUser() user: AuthUser,
    @Param('userId', IdPipe) userId: number,
    @Query(new ZodValidationPipe(yearQuerySchema)) q: z.infer<typeof yearQuerySchema>,
  ) {
    await this.access.assertCanView(user, userId);
    const year = q.year ?? this.balances.currentYear();
    const [balances, credits] = await Promise.all([this.balances.forUser(userId, year), this.credits.summary(userId)]);
    return { year, balances, credits };
  }

  @Post('leave-requests/:id/approve')
  @HttpCode(200)
  async approve(@CurrentUser() user: AuthUser, @Param('id', IdPipe) id: number) {
    return { request: await this.leave.approve(user, id) };
  }

  @Post('leave-requests/:id/reject')
  @HttpCode(200)
  async reject(@CurrentUser() user: AuthUser, @Param('id', IdPipe) id: number, @Body(new ZodValidationPipe(rejectSchema)) body: RejectInput) {
    return { request: await this.leave.reject(user, id, body.reason) };
  }

  /** Cancel an already-approved request (reason required). */
  @Post('leave-requests/:id/supervisor-cancel')
  @HttpCode(200)
  async supervisorCancel(@CurrentUser() user: AuthUser, @Param('id', IdPipe) id: number, @Body(new ZodValidationPipe(rejectSchema)) body: RejectInput) {
    return { request: await this.leave.cancelApproved(user, id, body.reason) };
  }
}
