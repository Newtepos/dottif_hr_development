import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type AuditAction =
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_DEACTIVATED'
  | 'USER_REACTIVATED'
  | 'USER_PASSWORD_RESET'
  | 'PASSWORD_CHANGED'
  | 'LEAVE_REQUEST_SUBMITTED'
  | 'LEAVE_REQUEST_CANCELLED'
  | 'LEAVE_REQUEST_APPROVED'
  | 'LEAVE_REQUEST_REJECTED'
  | 'ENTITLEMENT_ADJUSTED'
  | 'HOLIDAY_CREATED'
  | 'HOLIDAY_DELETED'
  | 'SHIFT_CHANGE_SUBMITTED'
  | 'SHIFT_CHANGE_CANCELLED'
  | 'SHIFT_CHANGE_APPROVED'
  | 'SHIFT_CHANGE_REJECTED'
  | 'SHIFT_CREDIT_CANCELLED'
  | 'SHIFT_CREDIT_EXPIRED'
  | 'YEARLY_ALLOCATION';

export interface AuditEntry {
  /** Who did it; null for system jobs. */
  actorId: number | null;
  action: AuditAction;
  entityType:
    | 'User'
    | 'LeaveRequest'
    | 'ShiftChangeRequest'
    | 'ShiftCredit'
    | 'LeaveEntitlement'
    | 'Holiday';
  entityId: number | string;
  details?: Prisma.InputJsonValue;
}

/** Writes the audit trail (proposal section 14). Pass `tx` to log inside the same transaction as the change. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry, tx: Prisma.TransactionClient = this.prisma) {
    await tx.auditLog.create({
      data: {
        actorId: entry.actorId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: String(entry.entityId),
        details: entry.details,
      },
    });
  }
}
