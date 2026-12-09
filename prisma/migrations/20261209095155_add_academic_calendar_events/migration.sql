-- CreateEnum
CREATE TYPE "AcademicCalendarCategory" AS ENUM ('HOLIDAY', 'DEADLINE', 'EXAM_PERIOD', 'MILESTONE', 'DORM_EVENT');

-- CreateEnum
CREATE TYPE "CalendarTransportAction" AS ENUM ('NONE', 'SUSPEND_DAY', 'ENABLE_EXAM_MODE', 'ENABLE_BREAK_MODE', 'RESUME_REGULAR');

-- CreateTable
CREATE TABLE "academic_calendar_event" (
    "id" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "termId" TEXT,
    "dedupKey" TEXT NOT NULL,
    "category" "AcademicCalendarCategory" NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "descriptionEn" TEXT,
    "descriptionAr" TEXT,
    "location" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "resumeDate" DATE,
    "hijriLabel" TEXT,
    "suggestedTransportAction" "CalendarTransportAction" NOT NULL DEFAULT 'NONE',
    "linkedFormId" TEXT,
    "actionUrl" TEXT,
    "actionLabelEn" TEXT,
    "actionLabelAr" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "academic_calendar_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "academic_calendar_event_startDate_endDate_idx" ON "academic_calendar_event"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "academic_calendar_event_academicYear_category_idx" ON "academic_calendar_event"("academicYear", "category");

-- CreateIndex
CREATE INDEX "academic_calendar_event_termId_idx" ON "academic_calendar_event"("termId");

-- CreateIndex
CREATE INDEX "academic_calendar_event_linkedFormId_idx" ON "academic_calendar_event"("linkedFormId");

-- CreateIndex
CREATE UNIQUE INDEX "academic_calendar_event_academicYear_dedupKey_key" ON "academic_calendar_event"("academicYear", "dedupKey");

-- AddForeignKey
ALTER TABLE "academic_calendar_event" ADD CONSTRAINT "academic_calendar_event_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academic_term"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_calendar_event" ADD CONSTRAINT "academic_calendar_event_linkedFormId_fkey" FOREIGN KEY ("linkedFormId") REFERENCES "form"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_calendar_event" ADD CONSTRAINT "academic_calendar_event_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddCheckConstraint
ALTER TABLE "academic_calendar_event" ADD CONSTRAINT "academic_calendar_event_date_range_check" CHECK ("endDate" >= "startDate");
