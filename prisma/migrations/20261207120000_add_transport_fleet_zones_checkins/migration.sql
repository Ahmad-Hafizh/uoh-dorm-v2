-- CreateEnum
CREATE TYPE "TransportScheduleMode" AS ENUM ('REGULAR', 'EXAM');

-- CreateEnum
CREATE TYPE "TransportTripDirection" AS ENUM ('OUTBOUND', 'RETURN');

-- CreateEnum
CREATE TYPE "StudentBusCheckinStatus" AS ENUM ('NOT_RIDING', 'EARLY_RETURN');

-- CreateTable
CREATE TABLE "transport_config" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "showBusScheduleToStudents" BOOLEAN NOT NULL DEFAULT false,
    "activeMode" "TransportScheduleMode" NOT NULL DEFAULT 'REGULAR',
    "outboundCutoffMinute" INTEGER NOT NULL DEFAULT 600,
    "earlyReleaseMinDuration" INTEGER NOT NULL DEFAULT 150,
    "noticeEn" TEXT,
    "noticeAr" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_zone" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "buildingAliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isDefaultFallback" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_bus" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plateNumber" TEXT,
    "capacity" INTEGER NOT NULL,
    "driverName" TEXT,
    "driverPhone" TEXT,
    "color" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_bus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_trip" (
    "id" TEXT NOT NULL,
    "mode" "TransportScheduleMode" NOT NULL DEFAULT 'REGULAR',
    "direction" "TransportTripDirection" NOT NULL,
    "departureMinute" INTEGER NOT NULL,
    "labelEn" TEXT,
    "labelAr" TEXT,
    "waitingPointEn" TEXT,
    "waitingPointAr" TEXT,
    "notesEn" TEXT,
    "notesAr" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_trip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_trip_assignment" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "busId" TEXT NOT NULL,
    "zoneId" TEXT,
    "waitingPointEn" TEXT,
    "waitingPointAr" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_trip_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_bus_checkin" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "StudentBusCheckinStatus" NOT NULL,
    "returnWaveMinute" INTEGER,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_bus_checkin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "transport_zone_code_key" ON "transport_zone"("code");

-- CreateIndex
CREATE INDEX "transport_trip_mode_direction_departureMinute_idx" ON "transport_trip"("mode", "direction", "departureMinute");

-- CreateIndex
CREATE INDEX "transport_trip_assignment_zoneId_idx" ON "transport_trip_assignment"("zoneId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_trip_assignment_tripId_busId_key" ON "transport_trip_assignment"("tripId", "busId");

-- CreateIndex
CREATE INDEX "student_bus_checkin_termId_date_idx" ON "student_bus_checkin"("termId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "student_bus_checkin_studentId_date_key" ON "student_bus_checkin"("studentId", "date");

-- AddForeignKey
ALTER TABLE "transport_trip_assignment" ADD CONSTRAINT "transport_trip_assignment_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "transport_trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_trip_assignment" ADD CONSTRAINT "transport_trip_assignment_busId_fkey" FOREIGN KEY ("busId") REFERENCES "transport_bus"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_trip_assignment" ADD CONSTRAINT "transport_trip_assignment_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "transport_zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_bus_checkin" ADD CONSTRAINT "student_bus_checkin_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_bus_checkin" ADD CONSTRAINT "student_bus_checkin_termId_fkey" FOREIGN KEY ("termId") REFERENCES "academic_term"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Check constraints
ALTER TABLE "transport_bus" ADD CONSTRAINT "transport_bus_capacity_check" CHECK ("capacity" >= 1 AND "capacity" <= 120);
ALTER TABLE "transport_trip" ADD CONSTRAINT "transport_trip_minute_check" CHECK ("departureMinute" >= 0 AND "departureMinute" < 1440);
