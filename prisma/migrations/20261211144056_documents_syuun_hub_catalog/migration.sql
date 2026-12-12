-- Syu'un Thullab 19-Service Hub catalog schema & seed (non-destructive)

-- 1. Additive schema extensions (preserving document_request_active_unique and all existing constraints)
ALTER TABLE "document_request" ADD COLUMN "studentSnapshot" JSONB;

ALTER TABLE "document_type"
    ADD COLUMN "category" TEXT NOT NULL DEFAULT 'GENERAL',
    ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 100;

-- 2. Idempotent seed/upsert for the 16 MS-Form & Travel/Financial/Immigration/Academic/General services
INSERT INTO "document_type" (
    "id",
    "code",
    "nameEn",
    "nameAr",
    "category",
    "sortOrder",
    "isSystem",
    "active",
    "canSelfUpload",
    "canRequest",
    "isOpen",
    "allowMultiple",
    "savesToVault",
    "hideWhenExpired",
    "iqomahOnly",
    "requiresAttachment",
    "requiresResultFile",
    "hasNumber",
    "hasIssueDate",
    "hasExpiryDate",
    "hasIssuedBy",
    "updatedAt"
) VALUES
    -- TRAVEL (10-19)
    (gen_random_uuid()::text, 'RETURN_TICKET', 'Round-Trip Flight Ticket', 'تذكرة سفر ذهاب وعودة', 'TRAVEL', 10, true, true, false, true, true, true, true, true, false, false, true, false, true, true, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'ONE_WAY_TICKET', 'One-Way Flight Ticket', 'تذكرة سفر ذهاب فقط', 'TRAVEL', 11, true, true, false, true, true, true, true, true, false, false, true, false, true, true, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'TICKET_REIMBURSEMENT', 'Flight Ticket Reimbursement', 'تعويض عن تذكرة سفر', 'TRAVEL', 12, true, true, false, true, true, true, false, false, false, true, false, false, false, false, false, CURRENT_TIMESTAMP),

    -- FINANCIAL (20-29)
    (gen_random_uuid()::text, 'ARRIVAL_ALLOWANCE', 'Arrival Allowance', 'صرف بدل قدوم', 'FINANCIAL', 20, true, true, false, true, true, false, false, false, false, true, false, false, false, false, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'GRADUATION_ALLOWANCE', 'Graduation Allowance', 'صرف بدل تخرج', 'FINANCIAL', 21, true, true, false, true, true, false, false, false, false, true, false, false, false, false, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'STIPEND_DISBURSEMENT', 'Stipend Disbursement', 'صرف مكافأة دراسية', 'FINANCIAL', 22, true, true, false, true, true, true, false, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'STUDENT_AID', 'Student Financial Aid', 'طلب إعانة طلابية', 'FINANCIAL', 23, true, true, false, true, true, true, false, false, false, true, false, false, false, false, false, CURRENT_TIMESTAMP),

    -- IMMIGRATION (30-39)
    (gen_random_uuid()::text, 'RESIDENCY', 'Iqama Renewal', 'طلب تجديد الإقامة', 'IMMIGRATION', 30, true, true, true, true, true, false, true, false, true, false, false, true, false, true, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'EXIT_REENTRY_VISA', 'Exit & Re-entry Visa', 'طلب تأشيرة خروج وعودة', 'IMMIGRATION', 31, true, true, false, true, true, true, true, true, true, false, true, false, false, true, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'FINAL_EXIT_VISA', 'Final Exit Visa', 'تأشيرة خروج نهائي', 'IMMIGRATION', 32, true, true, false, true, true, false, true, false, true, false, true, false, false, true, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'VISITOR_ID_RENEWAL', 'Visitor ID Renewal', 'طلب تجديد هوية الزائر', 'IMMIGRATION', 33, true, true, false, true, true, false, true, false, false, true, false, false, false, true, false, CURRENT_TIMESTAMP),

    -- ACADEMIC (40-49)
    (gen_random_uuid()::text, 'SEMESTER_DEFERRAL', 'Semester Deferral', 'تأجيل الفصل الدراسي', 'ACADEMIC', 40, true, true, false, true, true, true, false, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'SEMESTER_WITHDRAWAL', 'Semester Withdrawal', 'الإنسحاب من الفصل الدراسي', 'ACADEMIC', 41, true, true, false, true, true, true, false, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'EXTERNAL_UNIVERSITY_TRANSFER', 'External University Transfer', 'تحويل جامعة (خارجي)', 'ACADEMIC', 42, true, true, false, true, true, false, false, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'INTERNAL_MAJOR_TRANSFER', 'Internal Major Transfer', 'تحويل تخصص (داخلي)', 'ACADEMIC', 43, true, true, false, true, true, false, false, false, false, false, false, false, false, false, false, CURRENT_TIMESTAMP),

    -- GENERAL (50)
    (gen_random_uuid()::text, 'CAR_PURCHASE_LETTER', 'Car Purchase Authorization', 'طلبات شراء السيارات', 'GENERAL', 50, true, true, false, true, true, false, false, false, false, false, true, false, false, false, false, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO UPDATE SET
    "nameEn" = EXCLUDED."nameEn",
    "nameAr" = EXCLUDED."nameAr",
    "category" = EXCLUDED."category",
    "sortOrder" = EXCLUDED."sortOrder",
    "isSystem" = EXCLUDED."isSystem",
    "active" = EXCLUDED."active",
    "canSelfUpload" = EXCLUDED."canSelfUpload",
    "canRequest" = EXCLUDED."canRequest",
    "isOpen" = EXCLUDED."isOpen",
    "allowMultiple" = EXCLUDED."allowMultiple",
    "savesToVault" = EXCLUDED."savesToVault",
    "hideWhenExpired" = EXCLUDED."hideWhenExpired",
    "iqomahOnly" = EXCLUDED."iqomahOnly",
    "requiresAttachment" = EXCLUDED."requiresAttachment",
    "requiresResultFile" = EXCLUDED."requiresResultFile",
    "hasNumber" = EXCLUDED."hasNumber",
    "hasIssueDate" = EXCLUDED."hasIssueDate",
    "hasExpiryDate" = EXCLUDED."hasExpiryDate",
    "hasIssuedBy" = EXCLUDED."hasIssuedBy",
    "updatedAt" = CURRENT_TIMESTAMP;

-- 3. Preserve existing flags & names for PASSPORT, LETTER_OF_ENROLLMENT, OTHER; only set category & sortOrder
UPDATE "document_type"
SET "category" = 'GENERAL', "sortOrder" = 51, "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'PASSPORT';

UPDATE "document_type"
SET "category" = 'GENERAL', "sortOrder" = 52, "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'LETTER_OF_ENROLLMENT';

UPDATE "document_type"
SET "category" = 'GENERAL', "sortOrder" = 59, "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'OTHER';
