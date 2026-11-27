-- AlterTable
ALTER TABLE "user"
ADD COLUMN "announcementsLastReadAt" TIMESTAMP(3),
ADD COLUMN "documentsLastReadAt" TIMESTAMP(3),
ADD COLUMN "permissionsLastReadAt" TIMESTAMP(3);
