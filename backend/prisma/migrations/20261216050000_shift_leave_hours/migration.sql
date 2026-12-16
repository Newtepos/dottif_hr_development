-- AlterEnum
ALTER TYPE "DayPortion" ADD VALUE 'HOURS';

-- AlterTable
ALTER TABLE "LeaveRequest" ADD COLUMN     "hours" DECIMAL(5,1);
