import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Backend permission rules shared by the leave, Shift Change and approval modules (stages 3 to 5):
 * - Supervisors manage only employees assigned to them.
 * - Nobody approves or rejects their own request, whatever their role.
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Throws unless `actor` is the assigned supervisor of `employeeId` (and not the employee). */
  async assertSupervisorOf(actor: AuthUser, employeeId: number) {
    if (actor.id === employeeId) {
      throw new ForbiddenException(
        'You cannot approve or reject your own request',
      );
    }
    const employee = await this.prisma.user.findUnique({
      where: { id: employeeId },
      select: { supervisorId: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    if (employee.supervisorId !== actor.id) {
      throw new ForbiddenException('This employee is not assigned to you');
    }
  }

  /** Employees see their own data; their supervisor and admins may view it too. */
  async assertCanView(actor: AuthUser, employeeId: number) {
    if (actor.id === employeeId || actor.role === 'ADMIN') return;
    const employee = await this.prisma.user.findUnique({
      where: { id: employeeId },
      select: { supervisorId: true },
    });
    if (!employee || employee.supervisorId !== actor.id) {
      throw new ForbiddenException('You do not have access to this employee');
    }
  }
}
