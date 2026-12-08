import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type AuthUser,
  type JwtPayload,
  SESSION_COOKIE,
} from './auth.types.js';
import { IS_PUBLIC_KEY } from './decorators.js';

/**
 * Global guard: every endpoint needs a valid session cookie unless marked @Public().
 * The user is re-read from the database each time, so a deactivated account or a
 * changed role takes effect immediately, not when the token expires.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || !token)
      throw new UnauthorizedException('Not signed in');

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Session expired, please sign in again');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        supervisorId: true,
        isActive: true,
      },
    });
    if (!user || !user.isActive)
      throw new UnauthorizedException('Account is not active');

    const { isActive: _, ...authUser } = user;
    req.user = authUser;
    return true;
  }
}
