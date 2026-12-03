-- DropForeignKey
ALTER TABLE "file_record" DROP CONSTRAINT "file_record_uploadedById_fkey";

-- AlterTable
ALTER TABLE "file_record" ALTER COLUMN "uploadedById" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "file_record" ADD CONSTRAINT "file_record_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
