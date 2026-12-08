import {
  BadRequestException,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { publicUserSelect } from '../users/user.select.js';
import type { ChangePasswordInput, LoginInput } from './auth.schemas.js';
import type { JwtPayload } from './auth.types.js';

@Injectable()
export class AuthService implements OnModuleInit {
  /** Used to spend the same time on unknown emails as on wrong passwords. */
  private dummyHash = '';

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  async onModuleInit() {
    this.dummyHash = await argon2.hash('dummy-password-for-timing');
  }

  /** Returns a signed session token and the user, or throws one generic error. */
  async login({ email, password }: LoginInput) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { ...publicUserSelect, passwordHash: true },
    });

    const valid = await argon2.verify(
      user?.passwordHash ?? this.dummyHash,
      password,
    );
    if (!user || !valid)
      throw new UnauthorizedException('Invalid email or password');
    if (!user.isActive)
      throw new UnauthorizedException('This account has been deactivated');

    const { passwordHash: _, ...publicUser } = user;
    const payload: JwtPayload = { sub: user.id };
    const token = await this.jwt.signAsync(payload);
    return { token, user: publicUser };
  }

  me(userId: number) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: publicUserSelect,
    });
  }

  async changePassword(
    userId: number,
    { currentPassword, newPassword }: ChangePasswordInput,
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!(await argon2.verify(user.passwordHash, currentPassword))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: await argon2.hash(newPassword) },
      });
      await this.audit.log(
        {
          actorId: userId,
          action: 'PASSWORD_CHANGED',
          entityType: 'User',
          entityId: userId,
        },
        tx,
      );
    });
  }
}
