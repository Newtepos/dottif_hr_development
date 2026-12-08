import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { IdPipe } from '../common/id.pipe.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Role } from '../generated/prisma/enums.js';
import { type CancelInput, cancelSchema, listMineSchema } from '../leave/leave.schemas.js';
import { ShiftChangeService } from './shift-change.service.js';
import { ShiftCreditService } from './shift-credit.service.js';
import { creditCancelSchema, type RejectInput, rejectSchema, type ShiftChangeInput, shiftChangeSchema } from './shift.schemas.js';

@Controller('shift-change-requests')
export class ShiftChangeController {
  constructor(private readonly shifts: ShiftChangeService) {}

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(shiftChangeSchema)) body: ShiftChangeInput) {
    return { request: await this.shifts.create(user, body) };
  }

  @Get('mine')
  async mine(@CurrentUser() user: AuthUser, @Query(new ZodValidationPipe(listMineSchema)) q: z.infer<typeof listMineSchema>) {
    return { requests: await this.shifts.listMine(user, q.status) };
  }

  @Roles(Role.SUPERVISOR, Role.ADMIN)
  @Get('team/pending')
  async teamPending(@CurrentUser() user: AuthUser) {
    return { requests: await this.shifts.teamPending(user) };
  }

  @Get(':id')
  async get(@CurrentUser() user: AuthUser, @Param('id', IdPipe) id: number) {
    return { request: await this.shifts.get(user, id) };
  }

  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(cancelSchema)) body: CancelInput,
  ) {
    return { request: await this.shifts.cancelOwnPending(user, id, body.reason) };
  }

  /** Only the employee's assigned supervisor may approve or reject (checked in the service). */
  @Post(':id/approve')
  @HttpCode(200)
  async approve(@CurrentUser() user: AuthUser, @Param('id', IdPipe) id: number) {
    return { request: await this.shifts.approve(user, id) };
  }

  @Post(':id/reject')
  @HttpCode(200)
  async reject(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(rejectSchema)) body: RejectInput,
  ) {
    return { request: await this.shifts.reject(user, id, body) };
  }
}

@Controller('shift-credits')
export class ShiftCreditsController {
  constructor(private readonly credits: ShiftCreditService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.credits.summary(user.id);
  }

  @Roles(Role.ADMIN)
  @Get()
  async overview() {
    return { hoursPerDay: this.credits.hoursPerDay, employees: await this.credits.overview() };
  }

  @Roles(Role.ADMIN)
  @Get('users/:userId')
  async forUser(@Param('userId', IdPipe) userId: number) {
    return { credits: await this.credits.forUser(userId) };
  }

  @Roles(Role.ADMIN)
  @Get(':id/transactions')
  async transactions(@Param('id', IdPipe) id: number) {
    return { transactions: await this.credits.transactions(id) };
  }

  @Roles(Role.ADMIN)
  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(creditCancelSchema)) body: z.infer<typeof creditCancelSchema>,
  ) {
    await this.credits.cancelCredit(user, id, body.reason);
    return { ok: true };
  }
}
