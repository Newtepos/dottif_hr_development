import { Module } from '@nestjs/common';
import { ShiftModule } from '../shift/shift.module.js';
import { UsersModule } from '../users/users.module.js';
import { ApprovalsController } from './approvals.controller.js';
import { DashboardController } from './dashboard.controller.js';
import { HolidaysController } from './holidays.controller.js';
import { LeaveBalanceService } from './leave-balance.service.js';
import { LeaveBalancesController } from './leave-balances.controller.js';
import { LeaveRequestsController } from './leave-requests.controller.js';
import { LeaveRequestsService } from './leave-requests.service.js';

@Module({
  imports: [UsersModule, ShiftModule],
  controllers: [ApprovalsController, DashboardController, LeaveRequestsController, LeaveBalancesController, HolidaysController],
  providers: [LeaveBalanceService, LeaveRequestsService],
  exports: [LeaveBalanceService, LeaveRequestsService],
})
export class LeaveModule {}
