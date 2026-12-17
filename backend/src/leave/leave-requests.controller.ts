import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { IdPipe } from '../common/id.pipe.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { MAX_ATTACHMENT_BYTES } from '../storage/file-type.js';
import { LeaveRequestsService, type UploadedFile as File } from './leave-requests.service.js';
import {
  type CancelInput,
  cancelSchema,
  type LeaveRequestInput,
  leaveRequestSchema,
  listMineSchema,
} from './leave.schemas.js';

@Controller()
export class LeaveRequestsController {
  constructor(private readonly leave: LeaveRequestsService) {}

  @Get('leave-types')
  async types() {
    const types = await this.leave.leaveTypes();
    return {
      leaveTypes: types.map((t) => ({
        ...t,
        maxDaysPerYear: t.maxDaysPerYear === null ? null : Number(t.maxDaysPerYear),
        attachmentRequiredOver: t.attachmentRequiredOver === null ? null : Number(t.attachmentRequiredOver),
      })),
    };
  }

  /** POST /api/leave-requests/preview: day count and balance check, nothing is saved. */
  @Post('leave-requests/preview')
  @HttpCode(200)
  preview(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(leaveRequestSchema)) body: LeaveRequestInput) {
    return this.leave.preview(user, body);
  }

  /** POST /api/leave-requests (multipart/form-data, optional "file"). */
  @Post('leave-requests')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1 } }))
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(leaveRequestSchema)) body: LeaveRequestInput,
    @UploadedFile() file?: File,
  ) {
    return { request: await this.leave.create(user, body, file) };
  }

  @Get('leave-requests/mine')
  async mine(@CurrentUser() user: AuthUser, @Query(new ZodValidationPipe(listMineSchema)) q: z.infer<typeof listMineSchema>) {
    return { requests: await this.leave.listMine(user, q.status) };
  }

  /** Home calendar: people the signed-in user may view, themselves included. */
  @Get('leave-requests/calendar/people')
  async calendarPeople(@CurrentUser() user: AuthUser) {
    return { people: await this.leave.calendarPeople(user) };
  }

  /** Home calendar: one person's leave. Admin and CEO: anyone; supervisors: their team; everyone: themselves. */
  @Get('leave-requests/calendar/:userId')
  async calendarFor(@CurrentUser() user: AuthUser, @Param('userId', IdPipe) userId: number) {
    return { requests: await this.leave.calendarFor(user, userId) };
  }

  @Get('leave-requests/:id')
  async get(@CurrentUser() user: AuthUser, @Param('id', IdPipe) id: number) {
    return { request: await this.leave.get(user, id) };
  }

  @Post('leave-requests/:id/cancel')
  @HttpCode(200)
  async cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(cancelSchema)) body: CancelInput,
  ) {
    return { request: await this.leave.cancelOwnPending(user, id, body) };
  }

  @Get('leave-requests/:id/attachments/:attachmentId')
  async attachment(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: number,
    @Param('attachmentId', IdPipe) attachmentId: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.leave.attachment(user, id, attachmentId);
    res.setHeader('Content-Type', file.mime);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(file.stream);
  }
}
