-- AlterTable
ALTER TABLE "form" ADD COLUMN     "allowEditResponse" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "announceCategory" "AnnouncementCategory" NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "autoAnnounce" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maxResponses" INTEGER;
