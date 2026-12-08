import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type AuditAction =
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_DEACTIVATED'
  | 'USER_REACTIVATED'
  | 'USER_PASSWORD_RESET'
  | 'PASSWORD_CHANGED';

export interface AuditEntry {
  /** Who did it; null for system jobs. */
  actorId: number | null;
  action: AuditAction;
  entityType:
    | 'User'
    | 'LeaveRequest'
    | 'ShiftChangeRequest'
    | 'ShiftCredit'
    | 'LeaveEntitlement';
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
