-- Documents store the uploaded image/PDF's URL instead of a file id (values are kept),
-- and students can have a university card.

-- AlterEnum
ALTER TYPE "StudentDocumentType" ADD VALUE 'UNIVERSITY_CARD';

-- AlterTable
ALTER TABLE "student_document" RENAME COLUMN "fileId" TO "fileUrl";
