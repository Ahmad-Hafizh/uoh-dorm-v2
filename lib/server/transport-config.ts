import prisma from "@/lib/prisma";
import { formatMinuteTo24h, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import {
  DEFAULT_EARLY_RELEASE_MIN_DURATION,
  DEFAULT_OUTBOUND_CUTOFF_MINUTE,
  resolveBuildingZone,
} from "@/lib/schedule/transport-config-validation";
import { DEFAULT_EXAM_SESSION_CUTOFF_MINUTE } from "@/lib/schedule/exam-validation";
import { formatDateOnlyUtc } from "@/lib/server/schedules";
import type {
  Prisma,
  StudentBusCheckin,
  TransportBus,
  TransportConfig,
  TransportTrip,
  TransportZone,
} from "@/prisma/generated/prisma/client";

export { resolveBuildingZone };

export const transportTripInclude = {
  assignments: {
    include: {
      bus: true,
      zone: true,
    },
    orderBy: [{ bus: { sortOrder: "asc" } }, { createdAt: "asc" }],
  },
} satisfies Prisma.TransportTripInclude;

export type TransportTripWithAssignments = Prisma.TransportTripGetPayload<{
  include: typeof transportTripInclude;
}>;

export interface TransportConfigDto {
  id: string;
  showBusScheduleToStudents: boolean;
  showReturnWavesOnly: boolean;
  enableBusCheckin: boolean;
  activeMode: "REGULAR" | "EXAM" | "BREAK";
  outboundCutoffMinute: number;
  outboundCutoffTime: string;
  earlyReleaseMinDuration: number;
  examSessionCutoffMinute: number;
  examSessionCutoffTime: string;
  noticeEn: string | null;
  noticeAr: string | null;
  examNoticeEn: string | null;
  examNoticeAr: string | null;
  breakNoticeEn: string | null;
  breakNoticeAr: string | null;
  updatedAt: string;
}

export interface TransportZoneDto {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  buildingAliases: string[];
  isDefaultFallback: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TransportBusDto {
  id: string;
  name: string;
  plateNumber: string | null;
  capacity: number;
  driverName: string | null;
  driverPhone: string | null;
  color: string | null;
  notes: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TransportTripAssignmentDto {
  id: string;
  tripId: string;
  busId: string;
  zoneId: string | null;
  waitingPointEn: string | null;
  waitingPointAr: string | null;
  notes: string | null;
  bus: {
    id: string;
    name: string;
    plateNumber: string | null;
    capacity: number;
    driverName: string | null;
    driverPhone: string | null;
    color: string | null;
    isActive: boolean;
  };
  zone: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
    isDefaultFallback: boolean;
  } | null;
}

export interface TransportTripDto {
  id: string;
  mode: "REGULAR" | "EXAM" | "BREAK";
  direction: "OUTBOUND" | "RETURN";
  dayOfWeek: ScheduleDayOfWeek | null;
  specificDate: string | null;
  departureMinute: number;
  departureTime: string;
  labelEn: string | null;
  labelAr: string | null;
  waitingPointEn: string | null;
  waitingPointAr: string | null;
  notesEn: string | null;
  notesAr: string | null;
  isActive: boolean;
  sortOrder: number;
  assignments: TransportTripAssignmentDto[];
  createdAt: string;
  updatedAt: string;
}

export interface StudentBusCheckinDto {
  id: string;
  studentId: string;
  termId: string;
  date: string;
  status: "NOT_RIDING" | "EARLY_RETURN";
  returnWaveMinute: number | null;
  returnWaveTime: string | null;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toTransportConfigDto(config: TransportConfig): TransportConfigDto {
  return {
    id: config.id,
    showBusScheduleToStudents: config.showBusScheduleToStudents,
    showReturnWavesOnly: config.showReturnWavesOnly,
    enableBusCheckin: config.enableBusCheckin,
    activeMode: config.activeMode,
    outboundCutoffMinute: config.outboundCutoffMinute,
    outboundCutoffTime: formatMinuteTo24h(config.outboundCutoffMinute),
    earlyReleaseMinDuration: config.earlyReleaseMinDuration,
    examSessionCutoffMinute: config.examSessionCutoffMinute,
    examSessionCutoffTime: formatMinuteTo24h(config.examSessionCutoffMinute),
    noticeEn: config.noticeEn,
    noticeAr: config.noticeAr,
    examNoticeEn: config.examNoticeEn,
    examNoticeAr: config.examNoticeAr,
    breakNoticeEn: config.breakNoticeEn,
    breakNoticeAr: config.breakNoticeAr,
    updatedAt: config.updatedAt.toISOString(),
  };
}

export function toTransportZoneDto(zone: TransportZone): TransportZoneDto {
  return {
    id: zone.id,
    code: zone.code,
    nameEn: zone.nameEn,
    nameAr: zone.nameAr,
    buildingAliases: zone.buildingAliases,
    isDefaultFallback: zone.isDefaultFallback,
    sortOrder: zone.sortOrder,
    createdAt: zone.createdAt.toISOString(),
    updatedAt: zone.updatedAt.toISOString(),
  };
}

export function toTransportBusDto(bus: TransportBus): TransportBusDto {
  return {
    id: bus.id,
    name: bus.name,
    plateNumber: bus.plateNumber,
    capacity: bus.capacity,
    driverName: bus.driverName,
    driverPhone: bus.driverPhone,
    color: bus.color,
    notes: bus.notes,
    isActive: bus.isActive,
    sortOrder: bus.sortOrder,
    createdAt: bus.createdAt.toISOString(),
    updatedAt: bus.updatedAt.toISOString(),
  };
}

export function toTransportTripDto(trip: TransportTripWithAssignments): TransportTripDto {
  return {
    id: trip.id,
    mode: trip.mode,
    direction: trip.direction,
    dayOfWeek: trip.dayOfWeek ?? null,
    specificDate: trip.specificDate ? formatDateOnlyUtc(trip.specificDate) : null,
    departureMinute: trip.departureMinute,
    departureTime: formatMinuteTo24h(trip.departureMinute),
    labelEn: trip.labelEn,
    labelAr: trip.labelAr,
    waitingPointEn: trip.waitingPointEn,
    waitingPointAr: trip.waitingPointAr,
    notesEn: trip.notesEn,
    notesAr: trip.notesAr,
    isActive: trip.isActive,
    sortOrder: trip.sortOrder,
    assignments: trip.assignments.map((a) => ({
      id: a.id,
      tripId: a.tripId,
      busId: a.busId,
      zoneId: a.zoneId,
      waitingPointEn: a.waitingPointEn,
      waitingPointAr: a.waitingPointAr,
      notes: a.notes,
      bus: {
        id: a.bus.id,
        name: a.bus.name,
        plateNumber: a.bus.plateNumber,
        capacity: a.bus.capacity,
        driverName: a.bus.driverName,
        driverPhone: a.bus.driverPhone,
        color: a.bus.color,
        isActive: a.bus.isActive,
      },
      zone: a.zone
        ? {
            id: a.zone.id,
            code: a.zone.code,
            nameEn: a.zone.nameEn,
            nameAr: a.zone.nameAr,
            isDefaultFallback: a.zone.isDefaultFallback,
          }
        : null,
    })),
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
  };
}

export function toStudentBusCheckinDto(checkin: StudentBusCheckin): StudentBusCheckinDto {
  return {
    id: checkin.id,
    studentId: checkin.studentId,
    termId: checkin.termId,
    date: formatDateOnlyUtc(checkin.date),
    status: checkin.status,
    returnWaveMinute: checkin.returnWaveMinute,
    returnWaveTime:
      checkin.returnWaveMinute != null ? formatMinuteTo24h(checkin.returnWaveMinute) : null,
    reason: checkin.reason,
    createdAt: checkin.createdAt.toISOString(),
    updatedAt: checkin.updatedAt.toISOString(),
  };
}

const DEFAULT_ZONES = [
  {
    code: "SHARIAH_ADAB",
    nameEn: "Shariah, Arts & Language Institute",
    nameAr: "الشريعة والآداب ومعهد اللغة",
    buildingAliases: [
      "SHAR-M",
      "Shariah Male",
      "Shariah - Male",
      "Shariah",
      "Arts",
      "Adab",
      "Language Institute",
      "الشريعة",
      "الآداب",
      "معهد اللغة",
    ],
    isDefaultFallback: false,
    sortOrder: 1,
  },
  {
    code: "MADINAH_JAMIYYAH",
    nameEn: "Madinah Jami'iyyah (Main Campus)",
    nameAr: "المدينة الجامعية",
    buildingAliases: [],
    isDefaultFallback: true,
    sortOrder: 2,
  },
] as const;

const DEFAULT_BUSES = [
  {
    name: "Bus 1",
    plateNumber: null,
    capacity: 55,
    driverName: null,
    driverPhone: null,
    color: "blue",
    notes: null,
    isActive: true,
    sortOrder: 1,
  },
  {
    name: "Bus 2",
    plateNumber: null,
    capacity: 45,
    driverName: null,
    driverPhone: null,
    color: "emerald",
    notes: null,
    isActive: true,
    sortOrder: 2,
  },
  {
    name: "Bus 3",
    plateNumber: null,
    capacity: 30,
    driverName: null,
    driverPhone: null,
    color: "amber",
    notes: null,
    isActive: true,
    sortOrder: 3,
  },
] as const;

export interface FullTransportSetup {
  config: TransportConfig;
  zones: TransportZone[];
  buses: TransportBus[];
  trips: TransportTripWithAssignments[];
}

const TRANSPORT_SETUP_ADVISORY_LOCK_KEY = 728194;

const TRIP_ORDER_BY: Prisma.TransportTripOrderByWithRelationInput[] = [
  { mode: "asc" },
  { direction: "asc" },
  { dayOfWeek: "asc" },
  { specificDate: "asc" },
  { departureMinute: "asc" },
  { sortOrder: "asc" },
];

let pendingSetup: Promise<FullTransportSetup> | null = null;

async function fetchFullTransportSetup(): Promise<{
  config: TransportConfig | null;
  zones: TransportZone[];
  buses: TransportBus[];
  trips: TransportTripWithAssignments[];
}> {
  const [config, zones, buses, trips] = await Promise.all([
    prisma.transportConfig.findUnique({ where: { id: "default" } }),
    prisma.transportZone.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.transportBus.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.transportTrip.findMany({
      include: transportTripInclude,
      orderBy: TRIP_ORDER_BY,
    }),
  ]);
  return { config, zones, buses, trips };
}

async function runEnsureDefaultTransportSetup(): Promise<FullTransportSetup> {
  // Fast path: when already seeded, return immediately without taking a DB lock
  const current = await fetchFullTransportSetup();
  const hasRegular = current.trips.some((t) => t.mode === "REGULAR");
  const hasExam = current.trips.some((t) => t.mode === "EXAM");
  if (
    current.config &&
    current.zones.length > 0 &&
    current.buses.length > 0 &&
    hasRegular &&
    hasExam
  ) {
    return {
      config: current.config,
      zones: current.zones,
      buses: current.buses,
      trips: current.trips,
    };
  }

  // Serialized seeding across all workers/serverless instances via PostgreSQL advisory xact lock
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${TRANSPORT_SETUP_ADVISORY_LOCK_KEY})`;

      // 1. Singleton TransportConfig
      await tx.transportConfig.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          showBusScheduleToStudents: false,
          showReturnWavesOnly: false,
          enableBusCheckin: true,
          activeMode: "REGULAR",
          outboundCutoffMinute: DEFAULT_OUTBOUND_CUTOFF_MINUTE,
          earlyReleaseMinDuration: DEFAULT_EARLY_RELEASE_MIN_DURATION,
          examSessionCutoffMinute: DEFAULT_EXAM_SESSION_CUTOFF_MINUTE,
        },
        update: {},
      });

      // 2. Default Zones (only seed if table is empty)
      let zones = await tx.transportZone.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
      if (zones.length === 0) {
        await tx.transportZone.createMany({
          data: DEFAULT_ZONES.map((z) => ({
            code: z.code,
            nameEn: z.nameEn,
            nameAr: z.nameAr,
            buildingAliases: [...z.buildingAliases],
            isDefaultFallback: z.isDefaultFallback,
            sortOrder: z.sortOrder,
          })),
          skipDuplicates: true,
        });
        zones = await tx.transportZone.findMany({
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        });
      }

      // 3. Default Buses (only seed if table is empty)
      let buses = await tx.transportBus.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
      if (buses.length === 0) {
        await tx.transportBus.createMany({
          data: DEFAULT_BUSES.map((b) => ({ ...b })),
        });
        buses = await tx.transportBus.findMany({
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        });
      }

      const shariahZone = zones.find((z) => z.code === "SHARIAH_ADAB") ?? zones[0] ?? null;
      const madinahZone =
        zones.find((z) => z.code === "MADINAH_JAMIYYAH") ??
        zones.find((z) => z.isDefaultFallback) ??
        zones[1] ??
        null;
      const bus1 = buses[0] ?? null;
      const bus2 = buses[1] ?? null;
      const bus3 = buses[2] ?? null;

      // 4. Default REGULAR Trips + Assignments (only seed if REGULAR trips are empty)
      const regularCount = await tx.transportTrip.count({ where: { mode: "REGULAR" } });
      if (regularCount === 0) {
        const tripSpecs: Array<{
          direction: TransportTrip["direction"];
          departureMinute: number;
          labelEn: string;
          labelAr: string;
          sortOrder: number;
          assignments: Array<{ busId: string; zoneId: string | null }>;
        }> = [
          {
            direction: "OUTBOUND",
            departureMinute: 440, // 07:20
            labelEn: "First Morning Departure",
            labelAr: "الرحلة الصباحية الأولى",
            sortOrder: 1,
            assignments: [
              ...(bus1 ? [{ busId: bus1.id, zoneId: shariahZone?.id ?? null }] : []),
              ...(bus2 ? [{ busId: bus2.id, zoneId: madinahZone?.id ?? null }] : []),
              ...(bus3 ? [{ busId: bus3.id, zoneId: madinahZone?.id ?? null }] : []),
            ],
          },
          {
            direction: "OUTBOUND",
            departureMinute: 560, // 09:20
            labelEn: "Second Morning Departure",
            labelAr: "الرحلة الصباحية الثانية",
            sortOrder: 2,
            assignments: bus1 ? [{ busId: bus1.id, zoneId: null }] : [],
          },
          {
            direction: "RETURN",
            departureMinute: 720, // 12:00
            labelEn: "Return Wave 12:00",
            labelAr: "موجة العودة 12:00",
            sortOrder: 3,
            assignments: [
              ...(bus1 ? [{ busId: bus1.id, zoneId: shariahZone?.id ?? null }] : []),
              ...(bus2 ? [{ busId: bus2.id, zoneId: madinahZone?.id ?? null }] : []),
            ],
          },
          {
            direction: "RETURN",
            departureMinute: 780, // 13:00
            labelEn: "Return Wave 13:00",
            labelAr: "موجة العودة 13:00",
            sortOrder: 4,
            assignments: [
              ...(bus1 ? [{ busId: bus1.id, zoneId: shariahZone?.id ?? null }] : []),
              ...(bus2 ? [{ busId: bus2.id, zoneId: madinahZone?.id ?? null }] : []),
            ],
          },
          {
            direction: "RETURN",
            departureMinute: 900, // 15:00
            labelEn: "Return Wave 15:00",
            labelAr: "موجة العودة 15:00",
            sortOrder: 5,
            assignments: bus1 ? [{ busId: bus1.id, zoneId: null }] : [],
          },
        ];

        for (const spec of tripSpecs) {
          await tx.transportTrip.create({
            data: {
              mode: "REGULAR",
              direction: spec.direction,
              dayOfWeek: null,
              specificDate: null,
              departureMinute: spec.departureMinute,
              labelEn: spec.labelEn,
              labelAr: spec.labelAr,
              isActive: true,
              sortOrder: spec.sortOrder,
              ...(spec.assignments.length > 0
                ? {
                    assignments: {
                      create: spec.assignments.map((a) => ({
                        busId: a.busId,
                        zoneId: a.zoneId,
                      })),
                    },
                  }
                : {}),
            },
          });
        }
      }

      // 5. Default EXAM Trips + Assignments (only seed if EXAM trips are empty)
      const examCount = await tx.transportTrip.count({ where: { mode: "EXAM" } });
      if (examCount === 0) {
        const examSpecs: Array<{
          direction: TransportTrip["direction"];
          departureMinute: number;
          labelEn: string;
          labelAr: string;
          sortOrder: number;
          assignments: Array<{ busId: string; zoneId: string | null }>;
        }> = [
          {
            direction: "OUTBOUND",
            departureMinute: 480, // 08:00
            labelEn: "Session 1 Departure",
            labelAr: "ذهاب الفترة الأولى",
            sortOrder: 1,
            assignments: [
              ...(bus1 ? [{ busId: bus1.id, zoneId: shariahZone?.id ?? null }] : []),
              ...(bus2 ? [{ busId: bus2.id, zoneId: madinahZone?.id ?? null }] : []),
            ],
          },
          {
            direction: "OUTBOUND",
            departureMinute: 700, // 11:40
            labelEn: "Session 2 Departure",
            labelAr: "ذهاب الفترة الثانية",
            sortOrder: 2,
            assignments: [
              ...(bus1 ? [{ busId: bus1.id, zoneId: shariahZone?.id ?? null }] : []),
              ...(bus2 ? [{ busId: bus2.id, zoneId: madinahZone?.id ?? null }] : []),
            ],
          },
          {
            direction: "RETURN",
            departureMinute: 660, // 11:00
            labelEn: "Session 1 Return",
            labelAr: "عودة الفترة الأولى",
            sortOrder: 3,
            assignments: [
              ...(bus1 ? [{ busId: bus1.id, zoneId: shariahZone?.id ?? null }] : []),
              ...(bus2 ? [{ busId: bus2.id, zoneId: madinahZone?.id ?? null }] : []),
            ],
          },
          {
            direction: "RETURN",
            departureMinute: 900, // 15:00
            labelEn: "Session 2 Return",
            labelAr: "عودة الفترة الثانية",
            sortOrder: 4,
            assignments: [
              ...(bus1 ? [{ busId: bus1.id, zoneId: shariahZone?.id ?? null }] : []),
              ...(bus2 ? [{ busId: bus2.id, zoneId: madinahZone?.id ?? null }] : []),
            ],
          },
        ];

        for (const spec of examSpecs) {
          await tx.transportTrip.create({
            data: {
              mode: "EXAM",
              direction: spec.direction,
              dayOfWeek: null,
              specificDate: null,
              departureMinute: spec.departureMinute,
              labelEn: spec.labelEn,
              labelAr: spec.labelAr,
              isActive: true,
              sortOrder: spec.sortOrder,
              ...(spec.assignments.length > 0
                ? {
                    assignments: {
                      create: spec.assignments.map((a) => ({
                        busId: a.busId,
                        zoneId: a.zoneId,
                      })),
                    },
                  }
                : {}),
            },
          });
        }
      }
    },
    { maxWait: 10000, timeout: 20000 },
  );

  const fresh = await fetchFullTransportSetup();
  return {
    config: fresh.config!,
    zones: fresh.zones,
    buses: fresh.buses,
    trips: fresh.trips,
  };
}

/**
 * Idempotently ensures default TransportConfig, TransportZones (2), TransportBuses (3),
 * REGULAR TransportTrips (5), and EXAM TransportTrips (4) exist when tables are empty.
 * Protected against parallel race conditions by both an in-flight module promise lock and
 * a PostgreSQL transaction advisory lock (`pg_advisory_xact_lock`).
 */
export async function ensureDefaultTransportSetup(): Promise<FullTransportSetup> {
  if (pendingSetup) {
    return pendingSetup;
  }
  const run = runEnsureDefaultTransportSetup().finally(() => {
    if (pendingSetup === run) {
      pendingSetup = null;
    }
  });
  pendingSetup = run;
  return run;
}
