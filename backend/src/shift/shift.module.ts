import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { ShiftChangeController, ShiftCreditsController } from './shift-change.controller.js';
import { ShiftChangeService } from './shift-change.service.js';
import { ShiftCreditService } from './shift-credit.service.js';

@Module({
  imports: [UsersModule],
  controllers: [ShiftChangeController, ShiftCreditsController],
  providers: [ShiftChangeService, ShiftCreditService],
  exports: [ShiftChangeService, ShiftCreditService],
})
export class ShiftModule {}
