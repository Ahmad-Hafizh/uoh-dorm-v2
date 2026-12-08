-- CreateEnum
CREATE TYPE "ExamSlotType" AS ENUM ('REGULAR', 'TAARUDH');

-- CreateEnum
CREATE TYPE "StudentExamOverrideMode" AS ENUM ('USE_TAARUDH_MASTER', 'CUSTOM_DATE', 'NO_EXAM');

-- AlterTable
ALTER TABLE "transport_config" ADD COLUMN "examNoticeAr" TEXT,
ADD COLUMN "examNoticeEn" TEXT,
ADD COLUMN "examSessionCutoffMinute" INTEGER NOT NULL DEFAULT 720;

-- AlterTable
ALTER TABLE "transport_trip" ADD COLUMN "specificDate" DATE;

-- CreateTable
CREATE TABLE "exam_master_entry" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "normalizedCourseCode" TEXT NOT NULL,
    "courseCode" TEXT NOT NULL,
    "courseNameEn" TEXT,
    "courseNameAr" TEXT,
    "faculty" TEXT,
    "slotType" "ExamSlotType" NOT NULL DEFAULT 'REGULAR',
    "examDate" DATE NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "building" TEXT,
    "room" TEXT,
    "zoneId" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_master_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_exam_override" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "normalizedCourseCode" TEXT NOT NULL,
    "courseCode" TEXT NOT NULL,
    "courseName" TEXT,
    "mode" "StudentExamOverrideMode" NOT NULL,
    "masterEntryId" TEXT,
    "examDate" DATE,
    "startMinute" INTEGER,
    "endMinute" INTEGER,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "building" TEXT,
    "room" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_exam_override_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exam_master_entry_termId_examDate_idx" ON "exam_master_entry"("termId", "examDate");

-- CreateIndex
CREATE INDEX "exam_master_entry_termId_faculty_idx" ON "exam_master_entry"("termId", "faculty");

-- CreateIndex
CREATE UNIQUE INDEX "exam_master_entry_termId_normalizedCourseCode_slotType_key" ON "exam_master_entry"("termId", "normalizedCourseCode", "slotType");

-- CreateIndex
CREATE INDEX "student_exam_override_termId_examDate_idx" ON "student_exam_override"("termId", "examDate");

-- CreateIndex
CREATE UNIQUE INDEX "student_exam_override_studentId_termId_normalizedCourseCode_key" ON "student_exam_override"("studentId", "termId", "normalizedCourseCode");

-- CreateIndex
CREATE INDEX "transport_trip_mode_direction_specificDate_departureMinute_idx" ON "transport_trip"("mode", "direction", "specificDate", "departureMinute");

-- AddForeignKey
ALTER TABLE "exam_master_entry" ADD CONSTRAINT "exam_master_entry_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academic_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_master_entry" ADD CONSTRAINT "exam_master_entry_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "transport_zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_master_entry" ADD CONSTRAINT "exam_master_entry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_exam_override" ADD CONSTRAINT "student_exam_override_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_exam_override" ADD CONSTRAINT "student_exam_override_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academic_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_exam_override" ADD CONSTRAINT "student_exam_override_masterEntryId_fkey" FOREIGN KEY ("masterEntryId") REFERENCES "exam_master_entry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Check Constraint
ALTER TABLE "exam_master_entry" ADD CONSTRAINT "exam_master_entry_valid_minutes_check" CHECK ("startMinute" >= 0 AND "startMinute" < 1440 AND "endMinute" > "startMinute" AND "endMinute" <= 1440);
