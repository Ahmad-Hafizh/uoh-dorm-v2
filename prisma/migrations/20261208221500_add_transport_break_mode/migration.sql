-- AlterEnum
ALTER TYPE "TransportScheduleMode" ADD VALUE IF NOT EXISTS 'BREAK';

-- AlterTable
ALTER TABLE "transport_config" ADD COLUMN     "breakNoticeAr" TEXT,
ADD COLUMN     "breakNoticeEn" TEXT;
