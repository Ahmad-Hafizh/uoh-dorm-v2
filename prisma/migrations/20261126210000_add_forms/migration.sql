-- CreateTable
CREATE TABLE "form" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "draft" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3),
    "opensAt" TIMESTAMP(3),
    "closesAt" TIMESTAMP(3),
    "useLocation" BOOLEAN NOT NULL DEFAULT true,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "radius" INTEGER NOT NULL DEFAULT 50,
    "onePerDevice" BOOLEAN NOT NULL DEFAULT true,
    "fields" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "form_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_submission" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "studentId" TEXT,
    "universityId" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "studentArabicName" TEXT,
    "studentPhone" TEXT,
    "studentNationality" TEXT,
    "studentResidence" TEXT,
    "studentRoom" TEXT,
    "studentProgram" TEXT,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "accuracy" DOUBLE PRECISION,
    "deviceId" TEXT,
    "submissionId" TEXT NOT NULL,
    "isManual" BOOLEAN NOT NULL DEFAULT false,
    "addedById" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_submission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "form_draft_createdAt_idx" ON "form"("draft", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "form_submission_submissionId_key" ON "form_submission"("submissionId");

-- CreateIndex
CREATE INDEX "form_submission_formId_submittedAt_idx" ON "form_submission"("formId", "submittedAt");

-- CreateIndex
CREATE INDEX "form_submission_studentId_idx" ON "form_submission"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "form_submission_formId_universityId_key" ON "form_submission"("formId", "universityId");

-- CreateIndex
CREATE UNIQUE INDEX "form_submission_formId_deviceId_key" ON "form_submission"("formId", "deviceId");

-- AddForeignKey
ALTER TABLE "form" ADD CONSTRAINT "form_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_submission" ADD CONSTRAINT "form_submission_formId_fkey" FOREIGN KEY ("formId") REFERENCES "form"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_submission" ADD CONSTRAINT "form_submission_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_submission" ADD CONSTRAINT "form_submission_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
