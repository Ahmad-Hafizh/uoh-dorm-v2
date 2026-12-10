-- DropForeignKey
ALTER TABLE "complaint_message" DROP CONSTRAINT "complaint_message_senderId_fkey";

-- AlterTable
ALTER TABLE "complaint_message" ALTER COLUMN "senderId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "complaint_message" ADD CONSTRAINT "complaint_message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
