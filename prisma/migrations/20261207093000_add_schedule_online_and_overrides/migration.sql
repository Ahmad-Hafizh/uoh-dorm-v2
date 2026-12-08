-- CreateEnum
CREATE TYPE "ScheduleExceptionType" AS ENUM ('CANCELLED', 'ONLINE');

-- CreateEnum
CREATE TYPE "CampusOverrideType" AS ENUM ('SUSPENDED', 'ONLINE_ONLY');

-- AlterTable
ALTER TABLE "schedule_entry" ADD COLUMN "isOnline" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "schedule_entry_exception" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "type" "ScheduleExceptionType" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_entry_exception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campus_day_override" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "type" "CampusOverrideType" NOT NULL,
    "building" TEXT,
    "titleEn" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campus_day_override_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "schedule_entry_exception_date_idx" ON "schedule_entry_exception"("date");

-- CreateIndex
CREATE UNIQUE INDEX "schedule_entry_exception_entryId_date_key" ON "schedule_entry_exception"("entryId", "date");

-- CreateIndex
CREATE INDEX "campus_day_override_termId_date_idx" ON "campus_day_override"("termId", "date");

-- CreateIndex
CREATE INDEX "campus_day_override_date_idx" ON "campus_day_override"("date");

-- AddForeignKey
ALTER TABLE "schedule_entry_exception" ADD CONSTRAINT "schedule_entry_exception_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "schedule_entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campus_day_override" ADD CONSTRAINT "campus_day_override_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academic_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campus_day_override" ADD CONSTRAINT "campus_day_override_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill existing online schedule entries
UPDATE "schedule_entry"
SET "isOnline" = true
WHERE COALESCE("building", '') ~* '(\monline\M|blackboard|عن\s*بعد|بلاك\s*بورد)'
   OR COALESCE("campus", '') ~* '(\monline\M|blackboard|عن\s*بعد|بلاك\s*بورد)'
   OR COALESCE("room", '') ~* '(\monline\M|blackboard|عن\s*بعد|بلاك\s*بورد)';
