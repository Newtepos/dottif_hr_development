import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import argon2 from 'argon2';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { Prisma, Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { publicUserSelect } from './user.select.js';
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
} from './users.schemas.js';

/** Roles that can have employees assigned to them. */
const SUPERVISOR_ROLES: Role[] = [Role.SUPERVISOR, Role.ADMIN];

const toDate = (isoDate: string) => new Date(`${isoDate}T00:00:00.000Z`);

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list({ search, role, status }: ListUsersQuery) {
    const where: Prisma.UserWhereInput = {
      ...(role && { role }),
      ...(status !== 'all' && { isActive: status === 'active' }),
      ...(search && {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { position: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    return this.prisma.user.findMany({
      where,
      select: publicUserSelect,
      orderBy: [
        { isActive: 'desc' },
        { firstName: 'asc' },
        { lastName: 'asc' },
      ],
    });
  }

  async get(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
    if (!user) throw new NotFoundException('Employee not found');
    return user;
  }

  /** Active users an employee can be assigned to. */
  supervisorOptions() {
    return this.prisma.user.findMany({
      where: { isActive: true, role: { in: SUPERVISOR_ROLES } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        role: true,
        position: true,
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
  }

  /** A supervisor's (or admin's) own direct reports. */
  team(supervisorId: number) {
    return this.prisma.user.findMany({
      where: { supervisorId },
      select: publicUserSelect,
      orderBy: [{ isActive: 'desc' }, { firstName: 'asc' }],
    });
  }

  async create(actor: AuthUser, input: CreateUserInput) {
    if (input.supervisorId)
      await this.assertValidSupervisor(input.supervisorId, null);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            passwordHash: await argon2.hash(input.password),
            firstName: input.firstName,
            lastName: input.lastName,
            position: input.position ?? null,
            startDate: toDate(input.startDate),
            role: input.role,
            supervisorId: input.supervisorId ?? null,
          },
          select: publicUserSelect,
        });
        const { password: _, ...details } = input;
        await this.audit.log(
          {
            actorId: actor.id,
            action: 'USER_CREATED',
            entityType: 'User',
            entityId: user.id,
            details,
          },
          tx,
        );
        return user;
      });
    } catch (err) {
      throw this.mapUniqueError(err);
    }
  }

  async update(actor: AuthUser, id: number, input: UpdateUserInput) {
    const before = await this.get(id);
    const isSelf = actor.id === id;

    // Admins cannot lock themselves out.
    if (isSelf && input.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    if (isSelf && input.role !== undefined && input.role !== before.role) {
      throw new BadRequestException('You cannot change your own role');
    }

    if (input.supervisorId)
      await this.assertValidSupervisor(input.supervisorId, id);

    // A supervisor with active team members must hand them over first.
    const losesSupervisorRole =
      input.role !== undefined &&
      !SUPERVISOR_ROLES.includes(input.role) &&
      SUPERVISOR_ROLES.includes(before.role);
    const deactivating = input.isActive === false && before.isActive;
    if (losesSupervisorRole || deactivating) {
      const activeReports = await this.prisma.user.count({
        where: { supervisorId: id, isActive: true },
      });
      if (activeReports > 0) {
        throw new BadRequestException(
          `This person supervises ${activeReports} active employee(s). Assign them to another supervisor first.`,
        );
      }
    }

    const { password, startDate, ...rest } = input;
    const data: Prisma.UserUncheckedUpdateInput = {
      ...rest,
      ...(startDate && { startDate: toDate(startDate) }),
      ...(password && { passwordHash: await argon2.hash(password) }),
    };

    try {
      return await this.prisma.$transaction(async (tx) => {
        const after = await tx.user.update({
          where: { id },
          data,
          select: publicUserSelect,
        });

        const changes = this.diff(before, after);
        if (Object.keys(changes).length > 0) {
          await this.audit.log(
            {
              actorId: actor.id,
              action: 'USER_UPDATED',
              entityType: 'User',
              entityId: id,
              details: changes,
            },
            tx,
          );
        }
        if (before.isActive !== after.isActive) {
          await this.audit.log(
            {
              actorId: actor.id,
              action: after.isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
              entityType: 'User',
              entityId: id,
            },
            tx,
          );
        }
        if (password) {
          await this.audit.log(
            {
              actorId: actor.id,
              action: 'USER_PASSWORD_RESET',
              entityType: 'User',
              entityId: id,
            },
            tx,
          );
        }
        return after;
      });
    } catch (err) {
      throw this.mapUniqueError(err);
    }
  }

  /** The supervisor must exist, be active, hold a supervisor role, and not create a reporting loop. */
  private async assertValidSupervisor(
    supervisorId: number,
    userId: number | null,
  ) {
    if (supervisorId === userId)
      throw new BadRequestException('An employee cannot supervise themselves');

    const supervisor = await this.prisma.user.findUnique({
      where: { id: supervisorId },
      select: { isActive: true, role: true },
    });
    if (!supervisor) throw new BadRequestException('Supervisor not found');
    if (!supervisor.isActive)
      throw new BadRequestException('Supervisor account is inactive');
    if (!SUPERVISOR_ROLES.includes(supervisor.role)) {
      throw new BadRequestException(
        'The chosen supervisor does not have the Supervisor or Administrator role',
      );
    }

    if (userId === null) return;
    // Walk up the chain from the new supervisor; reaching userId means a loop.
    let current: number | null = supervisorId;
    for (let depth = 0; current !== null && depth < 50; depth++) {
      if (current === userId)
        throw new BadRequestException(
          'This assignment would create a reporting loop',
        );
      const next: { supervisorId: number | null } | null =
        await this.prisma.user.findUnique({
          where: { id: current },
          select: { supervisorId: true },
        });
      current = next?.supervisorId ?? null;
    }
  }

  private diff(
    before: Record<string, unknown>,
    after: Record<string, unknown>,
  ) {
    const fields = [
      'email',
      'firstName',
      'lastName',
      'position',
      'startDate',
      'role',
      'supervisorId',
      'isActive',
    ];
    const changes: Record<
      string,
      {
        from: string | number | boolean | null;
        to: string | number | boolean | null;
      }
    > = {};
    const plain = (v: unknown) =>
      v instanceof Date
        ? v.toISOString().slice(0, 10)
        : (v as string | number | boolean | null);
    for (const f of fields) {
      if (plain(before[f]) !== plain(after[f]))
        changes[f] = { from: plain(before[f]), to: plain(after[f]) };
    }
    return changes;
  }

  private mapUniqueError(err: unknown) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return new ConflictException('An account with this email already exists');
    }
    return err;
  }
}
