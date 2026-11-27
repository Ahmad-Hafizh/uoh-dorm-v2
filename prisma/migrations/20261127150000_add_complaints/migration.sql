-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ComplaintPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateTable
CREATE TABLE "complaint_category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "complaint_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint" (
    "id" TEXT NOT NULL,
    "ticketSeq" SERIAL NOT NULL,
    "ticketNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "locationDetails" TEXT,
    "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ComplaintStatus" NOT NULL DEFAULT 'PENDING',
    "priority" "ComplaintPriority" NOT NULL DEFAULT 'MEDIUM',
    "categoryId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "assignedToId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "complaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_message" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isInternalNote" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "complaint_category_name_key" ON "complaint_category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "complaint_ticketSeq_key" ON "complaint"("ticketSeq");

-- CreateIndex
CREATE UNIQUE INDEX "complaint_ticketNumber_key" ON "complaint"("ticketNumber");

-- CreateIndex
CREATE INDEX "complaint_studentId_createdAt_idx" ON "complaint"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "complaint_status_priority_idx" ON "complaint"("status", "priority");

-- CreateIndex
CREATE INDEX "complaint_categoryId_idx" ON "complaint"("categoryId");

-- CreateIndex
CREATE INDEX "complaint_assignedToId_idx" ON "complaint"("assignedToId");

-- CreateIndex
CREATE INDEX "complaint_message_complaintId_createdAt_idx" ON "complaint_message"("complaintId", "createdAt");

-- AddForeignKey
ALTER TABLE "complaint" ADD CONSTRAINT "complaint_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "complaint_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint" ADD CONSTRAINT "complaint_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint" ADD CONSTRAINT "complaint_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_message" ADD CONSTRAINT "complaint_message_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_message" ADD CONSTRAINT "complaint_message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed default helpdesk categories
INSERT INTO "complaint_category" ("id", "name", "description", "isActive", "updatedAt") VALUES
  ('cat-facility', 'Facility & Maintenance / المرافق والصيانة', 'General building, furniture, and dormitory facility issues', true, CURRENT_TIMESTAMP),
  ('cat-hvac', 'HVAC & Air Conditioning / التكييف والتهوية', 'AC cooling, heating, and ventilation issues', true, CURRENT_TIMESTAMP),
  ('cat-plumbing-elec', 'Plumbing & Electrical / السباكة والكهرباء', 'Water leaks, lighting, power outlets, and electrical repairs', true, CURRENT_TIMESTAMP),
  ('cat-roommate', 'Roommate & Housing / السكن وزميل الغرفة', 'Roommate concerns, noise, and room assignments', true, CURRENT_TIMESTAMP),
  ('cat-general', 'General & Other / عام وأخرى', 'General inquiries and other dormitory issues', true, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;
