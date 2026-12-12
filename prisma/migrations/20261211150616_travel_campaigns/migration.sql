-- CreateEnum
CREATE TYPE "TravelCampaignResponseStatus" AS ENUM ('TRAVELING', 'NOT_TRAVELING');

-- CreateTable
CREATE TABLE "travel_campaign" (
    "id" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "descriptionEn" TEXT,
    "descriptionAr" TEXT,
    "deadline" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "travel_campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "travel_campaign_response" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" "TravelCampaignResponseStatus" NOT NULL,
    "note" TEXT,
    "linkedRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "travel_campaign_response_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "travel_campaign_isActive_createdAt_idx" ON "travel_campaign"("isActive", "createdAt");

-- CreateIndex
CREATE INDEX "travel_campaign_response_campaignId_status_idx" ON "travel_campaign_response"("campaignId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "travel_campaign_response_campaignId_studentId_key" ON "travel_campaign_response"("campaignId", "studentId");

-- AddForeignKey
ALTER TABLE "travel_campaign" ADD CONSTRAINT "travel_campaign_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_campaign_response" ADD CONSTRAINT "travel_campaign_response_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "travel_campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_campaign_response" ADD CONSTRAINT "travel_campaign_response_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
