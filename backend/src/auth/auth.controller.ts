import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type LoginInput,
  loginSchema,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { type AuthUser, SESSION_COOKIE, SESSION_HOURS } from './auth.types.js';
import { CurrentUser, Public } from './decorators.js';
import { LoginThrottle } from './login-throttle.js';

@Controller('auth')
export class AuthController {
  private readonly throttle = new LoginThrottle();

  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** POST /api/auth/login: sets an httpOnly session cookie that JavaScript cannot read. */
  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const email = body.email.toLowerCase();
    const ip = req.ip ?? 'unknown';
    this.throttle.assertAllowed(email, ip);
    let result: Awaited<ReturnType<AuthService['login']>>;
    try {
      result = await this.auth.login(body);
    } catch (err) {
      if (err instanceof UnauthorizedException) this.throttle.fail(email, ip);
      throw err;
    }
    this.throttle.succeed(email);
    const { token, user } = result;
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      maxAge: SESSION_HOURS * 60 * 60 * 1000,
      path: '/',
    });
    return { user };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  /** GET /api/auth/me: the signed-in user; the frontend calls this on page load. */
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return { user: await this.auth.me(user.id) };
  }

  @Post('change-password')
  @HttpCode(204)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: ChangePasswordInput,
  ) {
    await this.auth.changePassword(user.id, body);
  }
}
