-- CreateEnum
CREATE TYPE "ResidenceStatus" AS ENUM ('INSIDE_SAKAN', 'OUTSIDE_SAKAN');

-- CreateEnum
CREATE TYPE "AcademicStatus" AS ENUM ('ACTIVE', 'ON_LEAVE');

-- CreateEnum
CREATE TYPE "ResidencyType" AS ENUM ('IQOMAH', 'STUDENT_VISA');

-- DropIndex
DROP INDEX "user_universityId_key";

-- AlterTable
ALTER TABLE "user" DROP COLUMN "phone",
DROP COLUMN "universityId";

-- CreateTable
CREATE TABLE "student" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "arabicName" TEXT NOT NULL,
    "englishName" TEXT NOT NULL,
    "nationality" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "arrivalDate" DATE,
    "programStudy" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "academicStatus" "AcademicStatus" NOT NULL DEFAULT 'ACTIVE',
    "residenceStatus" "ResidenceStatus" NOT NULL DEFAULT 'INSIDE_SAKAN',
    "roomNumber" TEXT,
    "address" TEXT,
    "passportNumber" TEXT NOT NULL,
    "passportExpiry" DATE NOT NULL,
    "passportIssueDate" DATE,
    "passportIssuingOffice" TEXT,
    "residencyNumber" TEXT NOT NULL,
    "residencyExpiry" DATE NOT NULL,
    "residencyType" "ResidencyType" NOT NULL DEFAULT 'IQOMAH',
    "photoUrl" TEXT,
    "passportFileId" TEXT,
    "residencyFileId" TEXT,
    "adminNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_userId_key" ON "student"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "student_universityId_key" ON "student"("universityId");

-- AddForeignKey
ALTER TABLE "student" ADD CONSTRAINT "student_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

