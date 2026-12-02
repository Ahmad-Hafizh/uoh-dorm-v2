-- CreateEnum
CREATE TYPE "PermissionType" AS ENUM ('OUT_OF_TOWN', 'OVERNIGHT', 'VACATION');

-- CreateEnum
CREATE TYPE "PermissionStatus" AS ENUM ('PENDING', 'APPROVED', 'ACTIVE', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "permission" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "permissionType" "PermissionType" NOT NULL DEFAULT 'OUT_OF_TOWN',
    "destination" TEXT,
    "transportationMode" TEXT,
    "overnightAddress" TEXT,
    "emergencyContact" TEXT,
    "ticketAttachmentId" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "PermissionStatus" NOT NULL DEFAULT 'PENDING',
    "adminNote" TEXT NOT NULL DEFAULT '',
    "handledById" TEXT,
    "startedAt" TIMESTAMP(3),
    "returnedAt" TIMESTAMP(3),
    "returnLatitude" DOUBLE PRECISION,
    "returnLongitude" DOUBLE PRECISION,
    "returnDistanceMeters" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "permission_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "system_setting"
ADD COLUMN "permissionGeofence" JSONB,
ADD COLUMN "permissionDefaultApprovalNote" TEXT;

-- CreateIndex
CREATE INDEX "permission_studentId_createdAt_idx" ON "permission"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "permission_status_createdAt_idx" ON "permission"("status", "createdAt");

-- CreateIndex
CREATE INDEX "permission_startDate_endDate_idx" ON "permission"("startDate", "endDate");

-- AddForeignKey
ALTER TABLE "permission" ADD CONSTRAINT "permission_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permission" ADD CONSTRAINT "permission_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
