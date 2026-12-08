-- AlterTable
ALTER TABLE "transport_config" ADD COLUMN "enableBusCheckin" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "showReturnWavesOnly" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "transport_trip" ADD COLUMN "dayOfWeek" "DayOfWeek";

-- CreateIndex
CREATE INDEX "transport_trip_mode_direction_dayOfWeek_departureMinute_idx" ON "transport_trip"("mode", "direction", "dayOfWeek", "departureMinute");
