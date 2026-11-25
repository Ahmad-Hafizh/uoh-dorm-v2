-- Unified Documents Catalog, Vault, Requests & Pluggable File Storage (data-preserving)

-- 1. New enums
CREATE TYPE "DocumentSource" AS ENUM ('SELF_UPLOAD', 'STAFF_ENTRY', 'REQUEST_FULFILLED');
CREATE TYPE "DocumentRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- 2. Unified Catalog: document_type
CREATE TABLE "document_type" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAr" TEXT,
    "descriptionEn" TEXT,
    "descriptionAr" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "canSelfUpload" BOOLEAN NOT NULL DEFAULT true,
    "canRequest" BOOLEAN NOT NULL DEFAULT false,
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "allowMultiple" BOOLEAN NOT NULL DEFAULT false,
    "savesToVault" BOOLEAN NOT NULL DEFAULT true,
    "hideWhenExpired" BOOLEAN NOT NULL DEFAULT false,
    "iqomahOnly" BOOLEAN NOT NULL DEFAULT false,
    "requiresAttachment" BOOLEAN NOT NULL DEFAULT false,
    "requiresResultFile" BOOLEAN NOT NULL DEFAULT false,
    "hasNumber" BOOLEAN NOT NULL DEFAULT false,
    "hasIssueDate" BOOLEAN NOT NULL DEFAULT false,
    "hasExpiryDate" BOOLEAN NOT NULL DEFAULT true,
    "hasIssuedBy" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_type_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "document_type_code_key" ON "document_type"("code");
CREATE UNIQUE INDEX "document_type_nameEn_key" ON "document_type"("nameEn");
CREATE UNIQUE INDEX "document_type_nameAr_key" ON "document_type"("nameAr");

-- 3. Seed built-in system document & request types before migrating existing student_document rows
INSERT INTO "document_type" (
    "id", "code", "nameEn", "nameAr", "isSystem", "active",
    "canSelfUpload", "canRequest", "isOpen", "allowMultiple", "savesToVault", "hideWhenExpired",
    "iqomahOnly", "requiresAttachment", "requiresResultFile",
    "hasNumber", "hasIssueDate", "hasExpiryDate", "hasIssuedBy"
) VALUES
    (gen_random_uuid()::text, 'PASSPORT', 'Passport', 'جواز السفر', true, true, true, true, true, false, true, false, false, true, false, true, true, true, true),
    (gen_random_uuid()::text, 'RESIDENCY', 'Iqomah / Student Visa', 'الإقامة / فيزا الطالب', true, true, true, true, true, false, true, false, false, false, false, true, false, true, false),
    (gen_random_uuid()::text, 'UNIVERSITY_CARD', 'University Card', 'البطاقة الجامعية', true, true, true, false, true, false, true, false, false, false, false, false, true, true, false),
    (gen_random_uuid()::text, 'BANK_IBAN_LETTER', 'Bank IBAN Letter', 'خطاب الآيبان البنكي', true, true, true, false, true, false, true, false, false, false, false, false, false, false, false),
    (gen_random_uuid()::text, 'HIGH_SCHOOL_CERTIFICATE', 'High School Certificate', 'شهادة الثانوية', true, true, true, false, true, false, true, false, false, false, false, false, false, false, false),
    (gen_random_uuid()::text, 'PHOTO', 'Personal Photo', 'الصورة الشخصية', true, true, true, false, true, false, true, false, false, false, false, false, false, false, false),
    (gen_random_uuid()::text, 'EXIT_REENTRY_VISA', 'Exit / Re-Entry Visa', 'تأشيرة خروج وعودة', true, true, false, true, true, true, true, true, true, false, true, false, false, true, false),
    (gen_random_uuid()::text, 'LETTER_OF_ENROLLMENT', 'Letter of Enrollment', 'خطاب قيد', true, true, false, true, true, true, true, true, false, false, true, false, true, false, false),
    (gen_random_uuid()::text, 'RETURN_TICKET', 'Return Ticket', 'تذكرة سفر', true, true, false, true, false, true, true, true, false, false, true, false, true, true, false),
    (gen_random_uuid()::text, 'OTHER', 'Other Document Request', 'طلب مستند آخر', true, true, false, true, true, true, false, false, false, false, false, false, false, false, false);

-- 4. Pluggable file storage metadata: file_record
CREATE TABLE "file_record" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_record_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "file_record_uploadedById_idx" ON "file_record"("uploadedById");
ALTER TABLE "file_record" ADD CONSTRAINT "file_record_uploadedById_fkey"
    FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 5. Orders / workflow: document_request
CREATE TABLE "document_request" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "documentTypeId" TEXT NOT NULL,
    "status" "DocumentRequestStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "dynamicData" JSONB,
    "attachmentFileIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "resultFileId" TEXT,
    "adminNote" TEXT,
    "handledById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_request_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "document_request_studentId_status_idx" ON "document_request"("studentId", "status");
CREATE INDEX "document_request_documentTypeId_status_idx" ON "document_request"("documentTypeId", "status");
CREATE INDEX "document_request_createdAt_idx" ON "document_request"("createdAt");

ALTER TABLE "document_request" ADD CONSTRAINT "document_request_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_request" ADD CONSTRAINT "document_request_documentTypeId_fkey"
    FOREIGN KEY ("documentTypeId") REFERENCES "document_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "document_request" ADD CONSTRAINT "document_request_resultFileId_fkey"
    FOREIGN KEY ("resultFileId") REFERENCES "file_record"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "document_request" ADD CONSTRAINT "document_request_handledById_fkey"
    FOREIGN KEY ("handledById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. Migrate existing student_document table in-place without losing any rows
ALTER TABLE "student_document"
    ADD COLUMN "id" TEXT,
    ADD COLUMN "documentTypeId" TEXT,
    ADD COLUMN "customName" TEXT,
    ADD COLUMN "source" "DocumentSource" NOT NULL DEFAULT 'STAFF_ENTRY',
    ADD COLUMN "sourceRequestId" TEXT,
    ADD COLUMN "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "fileId" TEXT;

UPDATE "student_document" sd
SET
    "id" = gen_random_uuid()::text,
    "documentTypeId" = dt."id"
FROM "document_type" dt
WHERE dt."code" = sd."type"::text;

UPDATE "student_document"
SET "id" = gen_random_uuid()::text
WHERE "id" IS NULL;

ALTER TABLE "student_document" DROP CONSTRAINT "student_document_pkey";
DROP INDEX IF EXISTS "student_document_type_number_key";
DROP INDEX IF EXISTS "student_document_type_expiresAt_idx";

ALTER TABLE "student_document"
    ALTER COLUMN "id" SET NOT NULL,
    ADD CONSTRAINT "student_document_pkey" PRIMARY KEY ("id"),
    DROP COLUMN "type";

DROP TYPE "StudentDocumentType";

CREATE UNIQUE INDEX "student_document_sourceRequestId_key" ON "student_document"("sourceRequestId");
CREATE UNIQUE INDEX "student_document_documentTypeId_number_key" ON "student_document"("documentTypeId", "number");
CREATE INDEX "student_document_studentId_isCurrent_idx" ON "student_document"("studentId", "isCurrent");
CREATE INDEX "student_document_documentTypeId_expiresAt_idx" ON "student_document"("documentTypeId", "expiresAt");

ALTER TABLE "student_document" ADD CONSTRAINT "student_document_documentTypeId_fkey"
    FOREIGN KEY ("documentTypeId") REFERENCES "document_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_document" ADD CONSTRAINT "student_document_sourceRequestId_fkey"
    FOREIGN KEY ("sourceRequestId") REFERENCES "document_request"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "student_document" ADD CONSTRAINT "student_document_fileId_fkey"
    FOREIGN KEY ("fileId") REFERENCES "file_record"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 7. Global print & system settings: system_setting
CREATE TABLE "system_setting" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "printLetterheadUrl" TEXT,
    "printLogoUrl" TEXT,
    "printHeaderTitleAr" TEXT,
    "printHeaderSubtitleAr" TEXT,
    "printHeaderTitleEn" TEXT,
    "printHeaderSubtitleEn" TEXT,
    "printLayoutStyle" TEXT NOT NULL DEFAULT 'standard',
    "printSignatureName" TEXT,
    "printFooterText" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_setting_pkey" PRIMARY KEY ("id")
);
