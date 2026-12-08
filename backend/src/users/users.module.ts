import { Module } from '@nestjs/common';
import { AccessService } from './access.service.js';
import { TeamController, UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  controllers: [UsersController, TeamController],
  providers: [UsersService, AccessService],
  exports: [UsersService, AccessService],
})
export class UsersModule {}
