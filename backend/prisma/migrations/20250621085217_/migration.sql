/*
  Warnings:

  - You are about to drop the column `leaveType` on the `LeaveBalance` table. All the data in the column will be lost.
  - You are about to drop the column `leaveStatus` on the `LeaveRequest` table. All the data in the column will be lost.
  - You are about to drop the column `leaveType` on the `LeaveRequest` table. All the data in the column will be lost.
  - Added the required column `leaveTypeId` to the `LeaveBalance` table without a default value. This is not possible if the table is not empty.
  - Added the required column `leaveTypeId` to the `LeaveRequest` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "LeaveBalance_userId_leaveType_key";

-- AlterTable
ALTER TABLE "LeaveBalance" DROP COLUMN "leaveType",
ADD COLUMN     "leaveTypeId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "LeaveRequest" DROP COLUMN "leaveStatus",
DROP COLUMN "leaveType",
ADD COLUMN     "leaveTypeId" INTEGER NOT NULL,
ADD COLUMN     "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
ALTER COLUMN "daysRequested" SET DATA TYPE DOUBLE PRECISION;

-- DropEnum
DROP TYPE "LeaveType";

-- CreateTable
CREATE TABLE "LeaveType" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "baseDays" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveType_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
