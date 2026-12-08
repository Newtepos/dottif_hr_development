-- AlterTable
ALTER TABLE "ShiftCredit" ADD COLUMN     "reservedHours" DECIMAL(5,1) NOT NULL DEFAULT 0,
ADD COLUMN     "usedHours" DECIMAL(5,1) NOT NULL DEFAULT 0;
