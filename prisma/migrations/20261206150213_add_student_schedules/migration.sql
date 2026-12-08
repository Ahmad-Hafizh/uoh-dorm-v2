-- CreateEnum
CREATE TYPE "DayOfWeek" AS ENUM ('SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY');

-- CreateEnum
CREATE TYPE "ScheduleSource" AS ENUM ('MANUAL', 'PDF_SSB_DETAIL', 'PDF_CLASSIC_GRID');

-- CreateEnum
CREATE TYPE "ScheduleSessionType" AS ENUM ('LECTURE', 'LABORATORY', 'TUTORIAL', 'OTHER');

-- CreateTable
CREATE TABLE "academic_term" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "academic_term_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_schedule" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "needsTransport" BOOLEAN NOT NULL DEFAULT true,
    "source" "ScheduleSource" NOT NULL DEFAULT 'MANUAL',
    "sourceFileId" TEXT,
    "totalCredits" DOUBLE PRECISION,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_entry" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "crn" TEXT,
    "courseCode" TEXT,
    "section" TEXT,
    "courseName" TEXT NOT NULL,
    "creditHours" DOUBLE PRECISION,
    "sessionType" "ScheduleSessionType" NOT NULL DEFAULT 'LECTURE',
    "dayOfWeek" "DayOfWeek" NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "campus" TEXT,
    "building" TEXT,
    "room" TEXT,
    "instructor" TEXT,
    "color" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "academic_term_code_key" ON "academic_term"("code");

-- CreateIndex
CREATE INDEX "student_schedule_termId_needsTransport_idx" ON "student_schedule"("termId", "needsTransport");

-- CreateIndex
CREATE INDEX "student_schedule_sourceFileId_idx" ON "student_schedule"("sourceFileId");

-- CreateIndex
CREATE UNIQUE INDEX "student_schedule_studentId_termId_key" ON "student_schedule"("studentId", "termId");

-- CreateIndex
CREATE INDEX "schedule_entry_scheduleId_dayOfWeek_idx" ON "schedule_entry"("scheduleId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "schedule_entry_dayOfWeek_startMinute_idx" ON "schedule_entry"("dayOfWeek", "startMinute");

-- CreateIndex
CREATE INDEX "schedule_entry_dayOfWeek_endMinute_idx" ON "schedule_entry"("dayOfWeek", "endMinute");

-- CreateIndex
CREATE INDEX "schedule_entry_building_idx" ON "schedule_entry"("building");

-- AddForeignKey
ALTER TABLE "student_schedule" ADD CONSTRAINT "student_schedule_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_schedule" ADD CONSTRAINT "student_schedule_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academic_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_schedule" ADD CONSTRAINT "student_schedule_sourceFileId_fkey" FOREIGN KEY ("sourceFileId") REFERENCES "file_record"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_entry" ADD CONSTRAINT "schedule_entry_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "student_schedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enforce at most one active academic term at the database level
CREATE UNIQUE INDEX "academic_term_single_active_unique"
  ON "academic_term" ("isActive")
  WHERE "isActive" = true;

-- Enforce valid minute-of-day bounds on schedule entries
ALTER TABLE "schedule_entry"
  ADD CONSTRAINT "schedule_entry_valid_minutes_check"
  CHECK ("startMinute" >= 0 AND "startMinute" < 1440 AND "endMinute" > "startMinute" AND "endMinute" <= 1440);

