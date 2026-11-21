-- Student profile restructure:
--  * student is keyed by "userId" (its separate "id" is dropped)
--  * study programs move to a "program" table referenced by student."programId"
--  * passport / residency details and uploaded files move to "student_document",
--    one row per (student, type); residencyType is derived from the number in code
--  * englishName is dropped (the English name is user."name"); most profile fields optional
-- Existing data is copied before any column is dropped.

-- CreateEnum
CREATE TYPE "StudentDocumentType" AS ENUM ('PASSPORT', 'RESIDENCY', 'PHOTO', 'HIGH_SCHOOL_CERTIFICATE', 'BANK_IBAN_LETTER');

-- ─── Programs ────────────────────────────────────────────────────

-- CreateTable
CREATE TABLE "program" (
    "id" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAr" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "program_nameEn_key" ON "program"("nameEn");

-- CreateIndex
CREATE UNIQUE INDEX "program_nameAr_key" ON "program"("nameAr");

-- One program per distinct existing programStudy value (Arabic name to be filled in by staff).
INSERT INTO "program" ("id", "nameEn", "updatedAt")
SELECT gen_random_uuid()::text, p.name, CURRENT_TIMESTAMP
FROM (SELECT DISTINCT trim("programStudy") AS name FROM "student") AS p
WHERE p.name IS NOT NULL AND p.name <> '';

-- AlterTable
ALTER TABLE "student" ADD COLUMN "programId" TEXT;

UPDATE "student" AS s
SET "programId" = p."id"
FROM "program" AS p
WHERE p."nameEn" = trim(s."programStudy");

-- CreateIndex
CREATE INDEX "student_programId_idx" ON "student"("programId");

-- AddForeignKey
ALTER TABLE "student" ADD CONSTRAINT "student_programId_fkey" FOREIGN KEY ("programId") REFERENCES "program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Student keyed by userId ─────────────────────────────────────

ALTER TABLE "student" DROP CONSTRAINT "student_pkey";
DROP INDEX "student_userId_key";
ALTER TABLE "student" ADD CONSTRAINT "student_pkey" PRIMARY KEY ("userId");
ALTER TABLE "student" DROP COLUMN "id";

-- ─── Documents ───────────────────────────────────────────────────

-- CreateTable
CREATE TABLE "student_document" (
    "studentId" TEXT NOT NULL,
    "type" "StudentDocumentType" NOT NULL,
    "fileId" TEXT,
    "number" TEXT,
    "issuedAt" DATE,
    "expiresAt" DATE,
    "issuedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_document_pkey" PRIMARY KEY ("studentId","type")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_document_type_number_key" ON "student_document"("type", "number");

-- CreateIndex
CREATE INDEX "student_document_type_expiresAt_idx" ON "student_document"("type", "expiresAt");

-- AddForeignKey
ALTER TABLE "student_document" ADD CONSTRAINT "student_document_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy passport / residency details and files.
INSERT INTO "student_document" ("studentId", "type", "fileId", "number", "issuedAt", "expiresAt", "issuedBy", "updatedAt")
SELECT "userId", 'PASSPORT', "passportFileId", "passportNumber", "passportIssueDate", "passportExpiry", "passportIssuingOffice", CURRENT_TIMESTAMP
FROM "student"
WHERE COALESCE("passportFileId", "passportNumber", "passportIssuingOffice") IS NOT NULL
   OR "passportIssueDate" IS NOT NULL OR "passportExpiry" IS NOT NULL;

INSERT INTO "student_document" ("studentId", "type", "fileId", "number", "expiresAt", "updatedAt")
SELECT "userId", 'RESIDENCY', "residencyFileId", "residencyNumber", "residencyExpiry", CURRENT_TIMESTAMP
FROM "student"
WHERE COALESCE("residencyFileId", "residencyNumber") IS NOT NULL OR "residencyExpiry" IS NOT NULL;

INSERT INTO "student_document" ("studentId", "type", "fileId", "updatedAt")
SELECT "userId", 'PHOTO', "photoUrl", CURRENT_TIMESTAMP
FROM "student"
WHERE "photoUrl" IS NOT NULL;

-- ─── Drop moved columns, relax required fields ───────────────────

-- AlterTable
ALTER TABLE "student" DROP COLUMN "englishName",
DROP COLUMN "programStudy",
DROP COLUMN "passportNumber",
DROP COLUMN "passportExpiry",
DROP COLUMN "passportIssueDate",
DROP COLUMN "passportIssuingOffice",
DROP COLUMN "residencyNumber",
DROP COLUMN "residencyExpiry",
DROP COLUMN "residencyType",
DROP COLUMN "photoUrl",
DROP COLUMN "passportFileId",
DROP COLUMN "residencyFileId",
ALTER COLUMN "arabicName" DROP NOT NULL,
ALTER COLUMN "nationality" DROP NOT NULL,
ALTER COLUMN "phone" DROP NOT NULL,
ALTER COLUMN "academicYear" DROP NOT NULL;

-- DropEnum
DROP TYPE "ResidencyType";
