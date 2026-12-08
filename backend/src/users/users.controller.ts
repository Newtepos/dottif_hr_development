import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { IdPipe } from '../common/id.pipe.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Role } from '../generated/prisma/enums.js';
import {
  type CreateUserInput,
  createUserSchema,
  type ListUsersQuery,
  listUsersSchema,
  type UpdateUserInput,
  updateUserSchema,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

/** Employee management: administrators only. No delete; deactivate instead. */
@Roles(Role.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listUsersSchema)) query: ListUsersQuery,
  ) {
    return { users: await this.users.list(query) };
  }

  @Get('supervisor-options')
  async supervisorOptions() {
    return { supervisors: await this.users.supervisorOptions() };
  }

  @Get(':id')
  async get(@Param('id', IdPipe) id: number) {
    return { user: await this.users.get(id) };
  }

  @Post()
  async create(
    @CurrentUser() actor: AuthUser,
    @Body(new ZodValidationPipe(createUserSchema)) body: CreateUserInput,
  ) {
    return { user: await this.users.create(actor, body) };
  }

  @Patch(':id')
  async update(
    @CurrentUser() actor: AuthUser,
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserInput,
  ) {
    return { user: await this.users.update(actor, id, body) };
  }
}

/** GET /api/team: a supervisor's own direct reports. */
@Roles(Role.SUPERVISOR, Role.ADMIN)
@Controller('team')
export class TeamController {
  constructor(private readonly users: UsersService) {}

  @Get()
  async team(@CurrentUser() user: AuthUser) {
    return { members: await this.users.team(user.id) };
  }
}
