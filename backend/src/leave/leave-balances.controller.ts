import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { IdPipe } from '../common/id.pipe.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Role } from '../generated/prisma/enums.js';
import { ShiftCreditService } from '../shift/shift-credit.service.js';
import { LeaveBalanceService } from './leave-balance.service.js';
import { type AdjustInput, adjustSchema, yearQuerySchema } from './leave.schemas.js';

type YearQuery = z.infer<typeof yearQuerySchema>;

@Controller('leave-balances')
export class LeaveBalancesController {
  constructor(
    private readonly balances: LeaveBalanceService,
    private readonly credits: ShiftCreditService,
  ) {}

  /** The signed-in user's balances for a year (default: this year). */
  @Get('me')
  async mine(@CurrentUser() user: AuthUser, @Query(new ZodValidationPipe(yearQuerySchema)) q: YearQuery) {
    const year = q.year ?? this.balances.currentYear();
    return { year, balances: await this.balances.forUser(user.id, year) };
  }

  /** Admin and CEO (view only): every active employee's balances for a year. */
  @Roles(Role.ADMIN, Role.CEO)
  @Get()
  async overview(@Query(new ZodValidationPipe(yearQuerySchema)) q: YearQuery) {
    const year = q.year ?? this.balances.currentYear();
    const [employees, credits] = await Promise.all([this.balances.overview(year), this.credits.overview()]);
    // Shift Change Credits are not yearly: each row carries the hours that can be used right now.
    const byUser = new Map(credits.map((c) => [c.id, c]));
    return {
      year,
      hoursPerDay: this.credits.hoursPerDay,
      employees: employees.map((e) => {
        const c = byUser.get(e.id);
        return {
          ...e,
          shiftCredit: {
            availableHours: c?.availableHours ?? 0,
            reservedHours: c?.reservedHours ?? 0,
            usedHours: c?.usedHours ?? 0,
          },
        };
      }),
    };
  }

  /** Admin and CEO: one employee's approved leave in a year (default: this year). */
  @Roles(Role.ADMIN, Role.CEO)
  @Get('users/:userId/approved-leave')
  async approvedLeave(@Param('userId', IdPipe) userId: number, @Query(new ZodValidationPipe(yearQuerySchema)) q: YearQuery) {
    const year = q.year ?? this.balances.currentYear();
    return { year, requests: await this.balances.approvedLeave(userId, year) };
  }

  /** Admin: allocate a leave year for all active employees. Running it twice creates nothing new. */
  @Roles(Role.ADMIN)
  @Post('allocate')
  @HttpCode(200)
  allocate(@Body(new ZodValidationPipe(z.object({ year: z.number().int().min(2000).max(2100) }))) body: { year: number }) {
    return this.balances.allocateYearForAll(body.year);
  }

  @Roles(Role.ADMIN)
  @Get(':id/transactions')
  async transactions(@Param('id', IdPipe) id: number) {
    return { transactions: await this.balances.transactions(id) };
  }

  /** Admin: add or remove days with a reason (recorded in the ledger and audit log). */
  @Roles(Role.ADMIN)
  @Post(':id/adjust')
  @HttpCode(200)
  async adjust(
    @CurrentUser() actor: AuthUser,
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(adjustSchema)) body: AdjustInput,
  ) {
    return { balance: await this.balances.adjust(actor, id, body.days, body.reason) };
  }
}
