import prisma from "@/lib/prisma";
import { notFound } from "@/lib/server/http";
import {
  formatMinuteTo24h,
  SAUDI_ACADEMIC_DAYS,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import {
  AFTER_LAST_WAVE_KEY,
  aggregateStudentDayEntries,
  applyStudentBusCheckin,
  computeEarlyReleaseSpilloverWave,
  DEFAULT_BUS_CAPACITIES,
  DEFAULT_OUTBOUND_TRIPS,
  DEFAULT_RETURN_WAVES,
  estimateBusAllocation,
  filterEffectiveInPersonEntriesForBus,
  getRiyadhDateRange,
  getRiyadhTodayDayOfWeek,
  isOnlineScheduleEntry,
  matchesBuildingFilter,
  normalizeBuildingKey,
  resolveBuildingZone,
  resolveOutboundSlot,
  resolveOutboundTrip,
  resolveReturnBucket,
  type BusAllocationEstimate,
  type ParsedTransportAnalyticsQuery,
} from "@/lib/schedule/analytics-validation";
import { DEFAULT_DB_RETURN_WAVES } from "@/lib/schedule/transport-config-validation";
import { resolveTripsForDay } from "@/lib/schedule/transport-auto-suggest";
import { formatIsoDateOnly, todayInRiyadhIso } from "@/lib/server/permissions";
import { formatDateOnlyUtc, toAcademicTermDto } from "@/lib/server/schedules";
import {
  ensureDefaultTransportSetup,
  toTransportConfigDto,
  toTransportZoneDto,
  type TransportConfigDto,
  type TransportTripWithAssignments,
  type TransportZoneDto,
} from "@/lib/server/transport-config";

export {
  AFTER_LAST_WAVE_KEY,
  aggregateStudentDayEntries,
  applyStudentBusCheckin,
  computeEarlyReleaseSpilloverWave,
  filterEffectiveInPersonEntriesForBus,
  isOnlineScheduleEntry,
  matchesBuildingFilter,
  resolveBuildingZone,
  resolveOutboundSlot,
  resolveOutboundTrip,
  resolveReturnBucket,
};

export interface ZoneBreakdownItemDto {
  zoneId: string | null;
  zoneCode: string;
  nameEn: string;
  nameAr: string;
  riderCount: number;
  potentialEarlyReleaseCount: number;
}

export interface AssignedBusSummaryDto {
  assignmentId: string;
  tripId: string;
  busId: string;
  busName: string;
  plateNumber: string | null;
  capacity: number;
  driverName: string | null;
  driverPhone: string | null;
  color: string | null;
  zoneId: string | null;
  zoneCode: string | null;
  zoneNameEn: string | null;
  zoneNameAr: string | null;
  waitingPointEn: string | null;
  waitingPointAr: string | null;
}

export interface OptedOutCheckinStudentRef extends AnalyticsStudentRef {
  checkinId: string;
  reason: string | null;
}

export interface StudentCheckinsSummaryDto {
  totalCount: number;
  notRidingCount: number;
  earlyReturnCount: number;
}

export interface ActiveCampusOverrideDto {
  id: string;
  termId: string;
  date: string;
  type: "SUSPENDED" | "ONLINE_ONLY";
  building: string | null;
  titleEn: string;
  titleAr: string;
  notes: string | null;
}

export interface ClassExceptionStudentItemDto {
  exceptionId: string;
  studentId: string;
  universityId: string | null;
  name: string;
  arabicName: string | null;
  roomNumber: string | null;
  entryId: string;
  courseCode: string | null;
  courseName: string;
  startTime: string;
  endTime: string;
  building: string | null;
  type: "CANCELLED" | "ONLINE";
  reason: string | null;
}

export interface ClassExceptionsSummaryDto {
  totalCount: number;
  cancelledCount: number;
  onlineCount: number;
  affectedStudentsCount: number;
  items: ClassExceptionStudentItemDto[];
}

export interface AnalyticsStudentRef {
  studentId: string;
  universityId: string | null;
  name: string;
  arabicName: string | null;
  roomNumber: string | null;
  residenceStatus: string;
  programEn: string | null;
  programAr: string | null;
  phone: string | null;
  earliestStartMinute: number;
  earliestStartTime: string;
  latestEndMinute: number;
  latestEndTime: string;
  firstBuilding: string | null;
  lastBuilding: string | null;
  firstZoneId: string | null;
  firstZoneCode: string | null;
  firstZoneNameEn: string | null;
  firstZoneNameAr: string | null;
  lastZoneId: string | null;
  lastZoneCode: string | null;
  lastZoneNameEn: string | null;
  lastZoneNameAr: string | null;
  outboundTripKey: string;
  outboundTripLabel: string;
  maxGapMinutes: number;
  gapWindow: string | null;
  hasLongGap: boolean;
  returnWaveKey: string;
  returnWaveLabel: string;
  isEarlyReturnCheckin: boolean;
  earlyReleaseToWaveMinute: number | null;
  earlyReleaseToWaveLabel: string | null;
  sessionCount: number;
  classExceptionsCount: number;
  classExceptionTypes: Array<"CANCELLED" | "ONLINE">;
}

export interface ExcludedLeaveStudentRef extends AnalyticsStudentRef {
  permissionId: string;
  permissionType: string;
  permissionStatus: string;
  destination: string;
  startDate: string;
  endDate: string;
}

export interface TransportBucketDto {
  key: string;
  minute: number | null;
  label: string;
  riderCount: number;
  longGapCount: number;
  potentialEarlyReleaseCount: number;
  allocation: BusAllocationEstimate;
  zoneBreakdown: ZoneBreakdownItemDto[];
  assignedBuses: AssignedBusSummaryDto[];
  students: AnalyticsStudentRef[];
  potentialEarlyReleaseStudents: AnalyticsStudentRef[];
}

export interface WeeklyMatrixRowDto {
  dayOfWeek: ScheduleDayOfWeek;
  totalRiders: number;
  longGapCount: number;
  selfTransportCount: number;
  outboundPeakTime: string | null;
  outboundPeakCount: number;
  returnWaves: Array<{
    key: string;
    label: string;
    riderCount: number;
    busesNeeded: number;
    status: BusAllocationEstimate["status"];
  }>;
}

export interface ComplianceDirectoryItemDto {
  studentId: string;
  universityId: string | null;
  name: string;
  arabicName: string | null;
  roomNumber: string | null;
  residenceStatus: string;
  programEn: string | null;
  programAr: string | null;
  phone: string | null;
  submitted: boolean;
  needsTransport: boolean | null;
  totalCredits: number | null;
  totalSessions: number;
  dayStatus: "BUS_RIDER" | "APPROVED_LEAVE" | "SELF_TRANSPORT" | "DAY_OFF" | "MISSING_SCHEDULE";
  earliestStartTime: string | null;
  latestEndTime: string | null;
  firstBuilding: string | null;
  lastBuilding: string | null;
  firstZoneNameEn: string | null;
  firstZoneNameAr: string | null;
  lastZoneNameEn: string | null;
  lastZoneNameAr: string | null;
  returnWaveLabel: string | null;
  maxGapMinutes: number;
  gapWindow: string | null;
  hasLongGap: boolean;
  overriddenByCampus: boolean;
  classExceptionsCount: number;
  classExceptionTypes: Array<"CANCELLED" | "ONLINE">;
  checkinStatus: "NOT_RIDING" | "EARLY_RETURN" | null;
}

export interface TaarudhExamTodayStudentDto {
  studentId: string;
  universityId: string | null;
  name: string;
  arabicName: string | null;
  roomNumber: string | null;
  courseCode: string;
  courseName: string | null;
  startTime: string;
  endTime: string;
  building: string | null;
  room: string | null;
  isOnline: boolean;
}

export interface TransportAnalyticsResponse {
  activeTerm: ReturnType<typeof toAcademicTermDto> | null;
  term: ReturnType<typeof toAcademicTermDto> | null;
  transportConfig: TransportConfigDto;
  availableZones: TransportZoneDto[];
  filters: {
    mode: "WEEKLY" | "DATE";
    dayFilter: ScheduleDayOfWeek | "ALL";
    selectedDay: ScheduleDayOfWeek;
    date: string | null;
    building: string | null;
    zoneId: string | null;
    bucketMode: "WAVE" | "EXACT_30M";
    outboundTrips: number[];
    outboundCutoffMinute: number;
    waves: number[];
    busCapacities: number[];
  };
  availableBuildings: string[];
  activeCampusOverrides: ActiveCampusOverrideDto[];
  classExceptionsSummary: ClassExceptionsSummaryDto;
  checkinsSummary: StudentCheckinsSummaryDto;
  taarudhExamsToday: {
    count: number;
    students: TaarudhExamTodayStudentDto[];
  };
  summary: {
    totalActiveStudents: number;
    submittedCount: number;
    missingScheduleCount: number;
    compliancePercent: number;
    activeBusRidersCount: number;
    excludedApprovedLeaveCount: number;
    notRidingCheckinsCount: number;
    earlyReturnCheckinsCount: number;
    totalPotentialEarlyReleaseCount: number;
    selfTransportCount: number;
    dayOffCount: number;
    longGapRidersCount: number;
    peakReturnWave: {
      key: string;
      label: string;
      riderCount: number;
      busesNeeded: number;
      loadPercent: number;
      status: BusAllocationEstimate["status"];
    } | null;
  };
  weeklyMatrix: WeeklyMatrixRowDto[];
  outboundBuckets: TransportBucketDto[];
  returnBuckets: TransportBucketDto[];
  excludedStudents: ExcludedLeaveStudentRef[];
  optedOutStudents: OptedOutCheckinStudentRef[];
  complianceDirectory: ComplianceDirectoryItemDto[];
}

function buildZoneBreakdown(
  students: readonly AnalyticsStudentRef[],
  spilloverStudents: readonly AnalyticsStudentRef[],
  direction: "OUTBOUND" | "RETURN",
  zones: readonly TransportZoneDto[],
): ZoneBreakdownItemDto[] {
  const counts = new Map<
    string,
    {
      zoneId: string | null;
      zoneCode: string;
      nameEn: string;
      nameAr: string;
      sortOrder: number;
      riderCount: number;
      potentialEarlyReleaseCount: number;
    }
  >();

  const zoneOrderMap = new Map(zones.map((z) => [z.id, z.sortOrder]));

  const touch = (
    st: AnalyticsStudentRef,
    field: "riderCount" | "potentialEarlyReleaseCount",
  ) => {
    const zoneId = direction === "OUTBOUND" ? st.firstZoneId : st.lastZoneId;
    const zoneCode = (direction === "OUTBOUND" ? st.firstZoneCode : st.lastZoneCode) ?? "UNASSIGNED";
    const nameEn = (direction === "OUTBOUND" ? st.firstZoneNameEn : st.lastZoneNameEn) ?? "Unassigned";
    const nameAr = (direction === "OUTBOUND" ? st.firstZoneNameAr : st.lastZoneNameAr) ?? "غير محدد";
    const mapKey = zoneId ?? "__UNASSIGNED__";

    const existing = counts.get(mapKey);
    if (existing) {
      existing[field]++;
    } else {
      counts.set(mapKey, {
        zoneId,
        zoneCode,
        nameEn,
        nameAr,
        sortOrder: zoneId != null ? (zoneOrderMap.get(zoneId) ?? 998) : 999,
        riderCount: field === "riderCount" ? 1 : 0,
        potentialEarlyReleaseCount: field === "potentialEarlyReleaseCount" ? 1 : 0,
      });
    }
  };

  for (const st of students) touch(st, "riderCount");
  for (const st of spilloverStudents) touch(st, "potentialEarlyReleaseCount");

  return [...counts.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn))
    .map((item) => ({
      zoneId: item.zoneId,
      zoneCode: item.zoneCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      riderCount: item.riderCount,
      potentialEarlyReleaseCount: item.potentialEarlyReleaseCount,
    }));
}

function findAssignedBusesForBucket(
  direction: "OUTBOUND" | "RETURN",
  minute: number | null,
  activeTrips: readonly TransportTripWithAssignments[],
): AssignedBusSummaryDto[] {
  if (minute === null) return [];
  const matching = activeTrips.filter(
    (trip) => trip.direction === direction && trip.departureMinute === minute,
  );
  const out: AssignedBusSummaryDto[] = [];
  for (const trip of matching) {
    for (const a of trip.assignments) {
      if (!a.bus.isActive) continue;
      out.push({
        assignmentId: a.id,
        tripId: trip.id,
        busId: a.bus.id,
        busName: a.bus.name,
        plateNumber: a.bus.plateNumber,
        capacity: a.bus.capacity,
        driverName: a.bus.driverName,
        driverPhone: a.bus.driverPhone,
        color: a.bus.color,
        zoneId: a.zone?.id ?? null,
        zoneCode: a.zone?.code ?? null,
        zoneNameEn: a.zone?.nameEn ?? null,
        zoneNameAr: a.zone?.nameAr ?? null,
        waitingPointEn: a.waitingPointEn ?? trip.waitingPointEn ?? null,
        waitingPointAr: a.waitingPointAr ?? trip.waitingPointAr ?? null,
      });
    }
  }
  return out;
}

export async function getTransportAnalytics(
  query: ParsedTransportAnalyticsQuery,
): Promise<TransportAnalyticsResponse> {
  const [activeTerm, setup] = await Promise.all([
    prisma.academicTerm.findFirst({ where: { isActive: true } }),
    ensureDefaultTransportSetup(),
  ]);

  const transportConfigDto = toTransportConfigDto(setup.config);
  const availableZones = setup.zones.map(toTransportZoneDto);

  if (query.zoneId && !setup.zones.some((z) => z.id === query.zoneId)) {
    throw notFound("Transport zone not found");
  }

  const activeTrips = setup.trips.filter(
    (t) => t.isActive && t.mode === setup.config.activeMode,
  );
  const resolvedSelectedOutbound = resolveTripsForDay(
    activeTrips,
    query.selectedDay,
    "OUTBOUND",
  ).trips;
  const resolvedSelectedReturn = resolveTripsForDay(
    activeTrips,
    query.selectedDay,
    "RETURN",
  ).trips;

  const dbOutboundTrips = [
    ...new Set(resolvedSelectedOutbound.map((t) => t.departureMinute)),
  ].sort((a, b) => a - b);
  const effectiveOutboundTrips =
    dbOutboundTrips.length > 0 ? dbOutboundTrips : [...DEFAULT_OUTBOUND_TRIPS];

  const dbReturnWaves = [
    ...new Set(resolvedSelectedReturn.map((t) => t.departureMinute)),
  ].sort((a, b) => a - b);
  const defaultReturnWaves =
    dbReturnWaves.length > 0 ? dbReturnWaves : [...DEFAULT_DB_RETURN_WAVES];

  const dbBusCapacities = setup.buses
    .filter((b) => b.isActive)
    .map((b) => b.capacity);
  const defaultBusCapacities =
    dbBusCapacities.length > 0 ? dbBusCapacities : [...DEFAULT_BUS_CAPACITIES];

  const effectiveWaves = query.hasWavesOverride ? query.waves : defaultReturnWaves;
  const effectiveBusCapacities = query.hasBusCapacitiesOverride
    ? query.busCapacities
    : defaultBusCapacities;
  const outboundCutoffMinute = setup.config.outboundCutoffMinute;
  const earlyReleaseMinDuration = setup.config.earlyReleaseMinDuration;

  let targetTerm = activeTerm;
  if (query.termId) {
    if (activeTerm && activeTerm.id === query.termId) {
      targetTerm = activeTerm;
    } else {
      targetTerm = await prisma.academicTerm.findUnique({ where: { id: query.termId } });
      if (!targetTerm) {
        throw notFound("Academic term not found");
      }
    }
  }

  if (!targetTerm) {
    return {
      activeTerm: null,
      term: null,
      transportConfig: transportConfigDto,
      availableZones,
      filters: {
        mode: query.mode,
        dayFilter: query.dayFilter,
        selectedDay: query.selectedDay,
        date: query.date,
        building: query.building,
        zoneId: query.zoneId,
        bucketMode: query.bucketMode,
        outboundTrips: effectiveOutboundTrips,
        outboundCutoffMinute,
        waves: effectiveWaves,
        busCapacities: effectiveBusCapacities,
      },
      availableBuildings: [],
      activeCampusOverrides: [],
      classExceptionsSummary: {
        totalCount: 0,
        cancelledCount: 0,
        onlineCount: 0,
        affectedStudentsCount: 0,
        items: [],
      },
      checkinsSummary: {
        totalCount: 0,
        notRidingCount: 0,
        earlyReturnCount: 0,
      },
      taarudhExamsToday: {
        count: 0,
        students: [],
      },
      summary: {
        totalActiveStudents: 0,
        submittedCount: 0,
        missingScheduleCount: 0,
        compliancePercent: 0,
        activeBusRidersCount: 0,
        excludedApprovedLeaveCount: 0,
        notRidingCheckinsCount: 0,
        earlyReturnCheckinsCount: 0,
        totalPotentialEarlyReleaseCount: 0,
        selfTransportCount: 0,
        dayOffCount: 0,
        longGapRidersCount: 0,
        peakReturnWave: null,
      },
      weeklyMatrix: [],
      outboundBuckets: [],
      returnBuckets: [],
      excludedStudents: [],
      optedOutStudents: [],
      complianceDirectory: [],
    };
  }

  const riyadhRange =
    query.mode === "DATE" && query.date ? getRiyadhDateRange(query.date) : null;

  // Fetch active students + their schedule for targetTerm, and (when mode=DATE)
  // overlapping APPROVED permissions, CampusDayOverrides, ScheduleEntryExceptions, and StudentBusCheckins
  const [
    students,
    approvedPermissions,
    rawCampusOverrides,
    rawEntryExceptions,
    rawBusCheckins,
    rawTaarudhOverrides,
  ] = await Promise.all([
    prisma.student.findMany({
      where: { academicStatus: "ACTIVE" },
      select: {
        userId: true,
        arabicName: true,
        roomNumber: true,
        residenceStatus: true,
        phone: true,
        program: { select: { nameEn: true, nameAr: true } },
        user: { select: { name: true, universityId: true } },
        schedules: {
          where: { termId: targetTerm.id },
          take: 1,
          select: {
            id: true,
            needsTransport: true,
            totalCredits: true,
            entries: {
              select: {
                id: true,
                courseCode: true,
                courseName: true,
                dayOfWeek: true,
                startMinute: true,
                endMinute: true,
                campus: true,
                building: true,
                room: true,
                isOnline: true,
              },
            },
          },
        },
      },
      orderBy: [{ user: { name: "asc" } }],
    }),
    riyadhRange
      ? prisma.permission.findMany({
          where: {
            status: { in: ["APPROVED", "ACTIVE"] },
            startDate: { lte: riyadhRange.dateOnlyUtc },
            endDate: { gte: riyadhRange.dateOnlyUtc },
          },
          select: {
            id: true,
            studentId: true,
            permissionType: true,
            status: true,
            destination: true,
            overnightAddress: true,
            startDate: true,
            endDate: true,
          },
        })
      : Promise.resolve([]),
    riyadhRange
      ? prisma.campusDayOverride.findMany({
          where: {
            termId: targetTerm.id,
            date: riyadhRange.dateOnlyUtc,
          },
          orderBy: [{ building: "asc" }, { createdAt: "asc" }],
        })
      : Promise.resolve([]),
    riyadhRange
      ? prisma.scheduleEntryException.findMany({
          where: {
            date: riyadhRange.dateOnlyUtc,
            entry: {
              schedule: {
                termId: targetTerm.id,
              },
            },
          },
          select: {
            id: true,
            entryId: true,
            type: true,
            reason: true,
          },
        })
      : Promise.resolve([]),
    riyadhRange
      ? prisma.studentBusCheckin.findMany({
          where: {
            termId: targetTerm.id,
            date: riyadhRange.dateOnlyUtc,
          },
          select: {
            id: true,
            studentId: true,
            status: true,
            returnWaveMinute: true,
            reason: true,
          },
        })
      : Promise.resolve([]),
    riyadhRange
      ? prisma.studentExamOverride.findMany({
          where: {
            termId: targetTerm.id,
            mode: "USE_TAARUDH_MASTER",
            masterEntry: {
              slotType: "TAARUDH",
              examDate: riyadhRange.dateOnlyUtc,
            },
          },
          select: {
            studentId: true,
            courseCode: true,
            courseName: true,
            student: {
              select: {
                arabicName: true,
                roomNumber: true,
                user: { select: { name: true, universityId: true } },
              },
            },
            masterEntry: {
              select: {
                courseCode: true,
                courseNameEn: true,
                courseNameAr: true,
                startMinute: true,
                endMinute: true,
                building: true,
                room: true,
                isOnline: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const taarudhExamsTodayStudents: TaarudhExamTodayStudentDto[] = rawTaarudhOverrides
    .filter((ov) => ov.masterEntry !== null)
    .map((ov) => {
      const m = ov.masterEntry!;
      return {
        studentId: ov.studentId,
        universityId: ov.student.user.universityId,
        name: ov.student.user.name,
        arabicName: ov.student.arabicName,
        roomNumber: ov.student.roomNumber,
        courseCode: m.courseCode || ov.courseCode,
        courseName: ov.courseName ?? m.courseNameEn ?? m.courseNameAr ?? null,
        startTime: formatMinuteTo24h(m.startMinute),
        endTime: formatMinuteTo24h(m.endMinute),
        building: m.building,
        room: m.room,
        isOnline: m.isOnline,
      };
    });

  const permissionMap = new Map(approvedPermissions.map((p) => [p.studentId, p]));
  const checkinMap = new Map(rawBusCheckins.map((c) => [c.studentId, c]));
  const activeCampusOverrides: ActiveCampusOverrideDto[] = rawCampusOverrides.map((ov) => ({
    id: ov.id,
    termId: ov.termId,
    date: formatDateOnlyUtc(ov.date),
    type: ov.type,
    building: ov.building,
    titleEn: ov.titleEn,
    titleAr: ov.titleAr,
    notes: ov.notes,
  }));
  const exceptionByEntryId = new Map(
    rawEntryExceptions.map((ex) => [ex.entryId, ex]),
  );

  const classExceptionItems: ClassExceptionStudentItemDto[] = [];
  const classExceptionAffectedStudents = new Set<string>();
  let classExceptionCancelledCount = 0;
  let classExceptionOnlineCount = 0;

  // Collect all distinct physical buildings across the term (case- and whitespace-deduplicated)
  const buildingMap = new Map<string, string>();
  let hasFridayEntries = false;
  let hasSaturdayEntries = false;

  for (const st of students) {
    const entries = st.schedules[0]?.entries ?? [];
    for (const entry of entries) {
      const cleaned = entry.building?.trim().replace(/\s+/g, " ");
      if (
        cleaned &&
        !isOnlineScheduleEntry({ campus: null, building: cleaned, room: null })
      ) {
        const key = normalizeBuildingKey(cleaned);
        if (!buildingMap.has(key)) buildingMap.set(key, cleaned);
      }
      if (!isOnlineScheduleEntry(entry)) {
        if (entry.dayOfWeek === "FRIDAY") hasFridayEntries = true;
        if (entry.dayOfWeek === "SATURDAY") hasSaturdayEntries = true;
      }
    }
  }
  const availableBuildings = [...buildingMap.values()].sort((a, b) => a.localeCompare(b));

  const matrixDays: ScheduleDayOfWeek[] = [...SAUDI_ACADEMIC_DAYS];
  if (hasFridayEntries || query.selectedDay === "FRIDAY") matrixDays.push("FRIDAY");
  if (hasSaturdayEntries || query.selectedDay === "SATURDAY") matrixDays.push("SATURDAY");

  // Compliance counts across all active students
  const totalActiveStudents = students.length;
  let submittedCount = 0;
  let missingScheduleCount = 0;

  // Target day classification
  const activeBusRiders: AnalyticsStudentRef[] = [];
  const excludedStudents: ExcludedLeaveStudentRef[] = [];
  const optedOutStudents: OptedOutCheckinStudentRef[] = [];
  let earlyReturnCheckinsCount = 0;
  let selfTransportCount = 0;
  let dayOffCount = 0;
  const complianceDirectory: ComplianceDirectoryItemDto[] = [];

  // Weekly matrix accumulators
  const matrixByDay = new Map<
    ScheduleDayOfWeek,
    {
      totalRiders: number;
      longGapCount: number;
      selfTransportCount: number;
      outboundCounts: Map<string, number>;
      returnWaveCounts: Map<string, number>;
    }
  >();
  for (const d of matrixDays) {
    matrixByDay.set(d, {
      totalRiders: 0,
      longGapCount: 0,
      selfTransportCount: 0,
      outboundCounts: new Map(),
      returnWaveCounts: new Map(),
    });
  }

  for (const st of students) {
    const sched = st.schedules[0] ?? null;
    const allEntries = sched?.entries ?? [];
    const hasSubmitted = Boolean(sched && allEntries.length > 0);

    if (hasSubmitted) submittedCount++;
    else missingScheduleCount++;

    // Populate weekly matrix (WEEKLY pattern on other days; 3-layer + check-in DATE filters on selectedDay in DATE mode)
    for (const day of matrixDays) {
      const effectiveMode =
        query.mode === "DATE" && day === query.selectedDay ? "DATE" : "WEEKLY";
      const filtered = filterEffectiveInPersonEntriesForBus({
        entries: allEntries,
        dayOfWeek: day,
        mode: effectiveMode,
        buildingFilter: query.building,
        zoneFilterId: query.zoneId,
        zones: setup.zones,
        campusOverrides: activeCampusOverrides,
        entryExceptionsByEntryId: exceptionByEntryId,
      });

      if (filtered.entries.length === 0) continue;
      const bucket = matrixByDay.get(day)!;

      if (sched && !sched.needsTransport) {
        bucket.selfTransportCount++;
        continue;
      }

      // In DATE mode, exclude approved-leave students only on the selected date's weekday
      if (effectiveMode === "DATE" && permissionMap.has(st.userId)) {
        continue;
      }

      const agg = aggregateStudentDayEntries(filtered.entries);
      const defaultRetBucket = resolveReturnBucket(
        agg.latestEndMinute,
        query.bucketMode,
        effectiveWaves,
      );
      const appliedCheckin = applyStudentBusCheckin({
        mode: effectiveMode,
        checkin: checkinMap.get(st.userId),
        defaultReturnBucket: defaultRetBucket,
        bucketMode: query.bucketMode,
        waves: effectiveWaves,
      });

      if (appliedCheckin.optedOut) {
        continue;
      }

      bucket.totalRiders++;
      if (agg.hasLongGap) bucket.longGapCount++;

      const dayOutboundMinutes = [
        ...new Set(
          resolveTripsForDay(activeTrips, day, "OUTBOUND").trips.map(
            (t) => t.departureMinute,
          ),
        ),
      ].sort((a, b) => a - b);
      const dayEffectiveOutboundTrips =
        dayOutboundMinutes.length > 0 ? dayOutboundMinutes : effectiveOutboundTrips;

      const outKey = resolveOutboundTrip(
        agg.earliestStartMinute,
        dayEffectiveOutboundTrips,
        outboundCutoffMinute,
        query.bucketMode,
      ).label;
      bucket.outboundCounts.set(outKey, (bucket.outboundCounts.get(outKey) ?? 0) + 1);

      const retBucket = appliedCheckin.effectiveReturnBucket;
      bucket.returnWaveCounts.set(
        retBucket.key,
        (bucket.returnWaveCounts.get(retBucket.key) ?? 0) + 1,
      );
    }

    // Collect single-date class exception items for selectedDay in DATE mode
    if (query.mode === "DATE") {
      for (const e of allEntries) {
        if (e.dayOfWeek !== query.selectedDay) continue;
        if (isOnlineScheduleEntry(e)) continue;
        if (!matchesBuildingFilter(e.building, query.building)) continue;
        if (query.zoneId) {
          const rz = resolveBuildingZone(e.building, e.campus, setup.zones);
          if (!rz || rz.id !== query.zoneId) continue;
        }
        const ex = exceptionByEntryId.get(e.id);
        if (!ex) continue;
        classExceptionAffectedStudents.add(st.userId);
        if (ex.type === "CANCELLED") classExceptionCancelledCount++;
        else classExceptionOnlineCount++;
        classExceptionItems.push({
          exceptionId: ex.id,
          studentId: st.userId,
          universityId: st.user.universityId,
          name: st.user.name,
          arabicName: st.arabicName,
          roomNumber: st.roomNumber,
          entryId: e.id,
          courseCode: e.courseCode,
          courseName: e.courseName,
          startTime: formatMinuteTo24h(e.startMinute),
          endTime: formatMinuteTo24h(e.endMinute),
          building: e.building,
          type: ex.type,
          reason: ex.reason,
        });
      }
    }

    // Populate selectedDay detail & compliance directory using 3-layer bus filtering + zone filter
    const selectedFiltered = filterEffectiveInPersonEntriesForBus({
      entries: allEntries,
      dayOfWeek: query.selectedDay,
      mode: query.mode,
      buildingFilter: query.building,
      zoneFilterId: query.zoneId,
      zones: setup.zones,
      campusOverrides: activeCampusOverrides,
      entryExceptionsByEntryId: exceptionByEntryId,
    });
    const selectedEntries = selectedFiltered.entries;
    const overriddenByCampus = selectedFiltered.overriddenByCampusCount > 0;
    const classExceptionsCount = selectedFiltered.excludedExceptionCount;
    const classExceptionTypes = selectedFiltered.excludedExceptionTypes;
    const studentCheckin = query.mode === "DATE" ? (checkinMap.get(st.userId) ?? null) : null;

    if (!hasSubmitted) {
      complianceDirectory.push({
        studentId: st.userId,
        universityId: st.user.universityId,
        name: st.user.name,
        arabicName: st.arabicName,
        roomNumber: st.roomNumber,
        residenceStatus: st.residenceStatus,
        programEn: st.program?.nameEn ?? null,
        programAr: st.program?.nameAr ?? null,
        phone: st.phone,
        submitted: false,
        needsTransport: null,
        totalCredits: null,
        totalSessions: 0,
        dayStatus: "MISSING_SCHEDULE",
        earliestStartTime: null,
        latestEndTime: null,
        firstBuilding: null,
        lastBuilding: null,
        firstZoneNameEn: null,
        firstZoneNameAr: null,
        lastZoneNameEn: null,
        lastZoneNameAr: null,
        returnWaveLabel: null,
        maxGapMinutes: 0,
        gapWindow: null,
        hasLongGap: false,
        overriddenByCampus: false,
        classExceptionsCount: 0,
        classExceptionTypes: [],
        checkinStatus: null,
      });
      continue;
    }

    if (selectedEntries.length === 0) {
      dayOffCount++;
      complianceDirectory.push({
        studentId: st.userId,
        universityId: st.user.universityId,
        name: st.user.name,
        arabicName: st.arabicName,
        roomNumber: st.roomNumber,
        residenceStatus: st.residenceStatus,
        programEn: st.program?.nameEn ?? null,
        programAr: st.program?.nameAr ?? null,
        phone: st.phone,
        submitted: true,
        needsTransport: sched!.needsTransport,
        totalCredits: sched!.totalCredits,
        totalSessions: allEntries.length,
        dayStatus: "DAY_OFF",
        earliestStartTime: null,
        latestEndTime: null,
        firstBuilding: null,
        lastBuilding: null,
        firstZoneNameEn: null,
        firstZoneNameAr: null,
        lastZoneNameEn: null,
        lastZoneNameAr: null,
        returnWaveLabel: null,
        maxGapMinutes: 0,
        gapWindow: null,
        hasLongGap: false,
        overriddenByCampus,
        classExceptionsCount,
        classExceptionTypes,
        checkinStatus: studentCheckin?.status ?? null,
      });
      continue;
    }

    const agg = aggregateStudentDayEntries(selectedEntries);
    const firstZone = resolveBuildingZone(agg.firstBuilding, agg.firstCampus, setup.zones);
    const lastZone = resolveBuildingZone(agg.lastBuilding, agg.lastCampus, setup.zones);
    const outboundTrip = resolveOutboundTrip(
      agg.earliestStartMinute,
      effectiveOutboundTrips,
      outboundCutoffMinute,
      query.bucketMode,
    );
    const defaultRetBucket = resolveReturnBucket(
      agg.latestEndMinute,
      query.bucketMode,
      effectiveWaves,
    );
    const appliedCheckin = applyStudentBusCheckin({
      mode: query.mode,
      checkin: studentCheckin,
      defaultReturnBucket: defaultRetBucket,
      bucketMode: query.bucketMode,
      waves: effectiveWaves,
    });
    const effectiveRetBucket = appliedCheckin.effectiveReturnBucket;

    const earlyReleaseToWaveMinute =
      !appliedCheckin.optedOut &&
      !appliedCheckin.isEarlyReturnCheckin &&
      query.bucketMode === "WAVE"
        ? computeEarlyReleaseSpilloverWave({
            lastEntryStartMinute: agg.lastEntryStartMinute,
            lastEntryEndMinute: agg.lastEntryEndMinute,
            mappedReturnWaveMinute: effectiveRetBucket.minute,
            returnWaves: effectiveWaves,
            earlyReleaseMinDuration,
          })
        : null;

    const baseRef: AnalyticsStudentRef = {
      studentId: st.userId,
      universityId: st.user.universityId,
      name: st.user.name,
      arabicName: st.arabicName,
      roomNumber: st.roomNumber,
      residenceStatus: st.residenceStatus,
      programEn: st.program?.nameEn ?? null,
      programAr: st.program?.nameAr ?? null,
      phone: st.phone,
      earliestStartMinute: agg.earliestStartMinute,
      earliestStartTime: formatMinuteTo24h(agg.earliestStartMinute),
      latestEndMinute: agg.latestEndMinute,
      latestEndTime: formatMinuteTo24h(agg.latestEndMinute),
      firstBuilding: agg.firstBuilding,
      lastBuilding: agg.lastBuilding,
      firstZoneId: firstZone?.id ?? null,
      firstZoneCode: firstZone?.code ?? null,
      firstZoneNameEn: firstZone?.nameEn ?? null,
      firstZoneNameAr: firstZone?.nameAr ?? null,
      lastZoneId: lastZone?.id ?? null,
      lastZoneCode: lastZone?.code ?? null,
      lastZoneNameEn: lastZone?.nameEn ?? null,
      lastZoneNameAr: lastZone?.nameAr ?? null,
      outboundTripKey: outboundTrip.key,
      outboundTripLabel: outboundTrip.label,
      maxGapMinutes: agg.maxGapMinutes,
      gapWindow: agg.gapWindow,
      hasLongGap: agg.hasLongGap,
      returnWaveKey: effectiveRetBucket.key,
      returnWaveLabel: effectiveRetBucket.label,
      isEarlyReturnCheckin: appliedCheckin.isEarlyReturnCheckin,
      earlyReleaseToWaveMinute,
      earlyReleaseToWaveLabel:
        earlyReleaseToWaveMinute != null ? formatMinuteTo24h(earlyReleaseToWaveMinute) : null,
      sessionCount: agg.sessionCount,
      classExceptionsCount,
      classExceptionTypes,
    };

    if (!sched!.needsTransport) {
      selfTransportCount++;
      complianceDirectory.push({
        studentId: st.userId,
        universityId: st.user.universityId,
        name: st.user.name,
        arabicName: st.arabicName,
        roomNumber: st.roomNumber,
        residenceStatus: st.residenceStatus,
        programEn: st.program?.nameEn ?? null,
        programAr: st.program?.nameAr ?? null,
        phone: st.phone,
        submitted: true,
        needsTransport: false,
        totalCredits: sched!.totalCredits,
        totalSessions: allEntries.length,
        dayStatus: "SELF_TRANSPORT",
        earliestStartTime: baseRef.earliestStartTime,
        latestEndTime: baseRef.latestEndTime,
        firstBuilding: baseRef.firstBuilding,
        lastBuilding: baseRef.lastBuilding,
        firstZoneNameEn: baseRef.firstZoneNameEn,
        firstZoneNameAr: baseRef.firstZoneNameAr,
        lastZoneNameEn: baseRef.lastZoneNameEn,
        lastZoneNameAr: baseRef.lastZoneNameAr,
        returnWaveLabel: baseRef.returnWaveLabel,
        maxGapMinutes: baseRef.maxGapMinutes,
        gapWindow: baseRef.gapWindow,
        hasLongGap: baseRef.hasLongGap,
        overriddenByCampus,
        classExceptionsCount,
        classExceptionTypes,
        checkinStatus: studentCheckin?.status ?? null,
      });
      continue;
    }

    const activePerm = permissionMap.get(st.userId);
    if (query.mode === "DATE" && activePerm) {
      excludedStudents.push({
        ...baseRef,
        permissionId: activePerm.id,
        permissionType: activePerm.permissionType,
        permissionStatus: activePerm.status,
        destination: activePerm.destination || activePerm.overnightAddress || "",
        startDate: formatIsoDateOnly(activePerm.startDate),
        endDate: formatIsoDateOnly(activePerm.endDate),
      });
      complianceDirectory.push({
        studentId: st.userId,
        universityId: st.user.universityId,
        name: st.user.name,
        arabicName: st.arabicName,
        roomNumber: st.roomNumber,
        residenceStatus: st.residenceStatus,
        programEn: st.program?.nameEn ?? null,
        programAr: st.program?.nameAr ?? null,
        phone: st.phone,
        submitted: true,
        needsTransport: true,
        totalCredits: sched!.totalCredits,
        totalSessions: allEntries.length,
        dayStatus: "APPROVED_LEAVE",
        earliestStartTime: baseRef.earliestStartTime,
        latestEndTime: baseRef.latestEndTime,
        firstBuilding: baseRef.firstBuilding,
        lastBuilding: baseRef.lastBuilding,
        firstZoneNameEn: baseRef.firstZoneNameEn,
        firstZoneNameAr: baseRef.firstZoneNameAr,
        lastZoneNameEn: baseRef.lastZoneNameEn,
        lastZoneNameAr: baseRef.lastZoneNameAr,
        returnWaveLabel: baseRef.returnWaveLabel,
        maxGapMinutes: baseRef.maxGapMinutes,
        gapWindow: baseRef.gapWindow,
        hasLongGap: baseRef.hasLongGap,
        overriddenByCampus,
        classExceptionsCount,
        classExceptionTypes,
        checkinStatus: studentCheckin?.status ?? null,
      });
      continue;
    }

    if (query.mode === "DATE" && appliedCheckin.optedOut && studentCheckin) {
      optedOutStudents.push({
        ...baseRef,
        checkinId: studentCheckin.id,
        reason: studentCheckin.reason,
      });
      complianceDirectory.push({
        studentId: st.userId,
        universityId: st.user.universityId,
        name: st.user.name,
        arabicName: st.arabicName,
        roomNumber: st.roomNumber,
        residenceStatus: st.residenceStatus,
        programEn: st.program?.nameEn ?? null,
        programAr: st.program?.nameAr ?? null,
        phone: st.phone,
        submitted: true,
        needsTransport: true,
        totalCredits: sched!.totalCredits,
        totalSessions: allEntries.length,
        dayStatus: "SELF_TRANSPORT",
        earliestStartTime: baseRef.earliestStartTime,
        latestEndTime: baseRef.latestEndTime,
        firstBuilding: baseRef.firstBuilding,
        lastBuilding: baseRef.lastBuilding,
        firstZoneNameEn: baseRef.firstZoneNameEn,
        firstZoneNameAr: baseRef.firstZoneNameAr,
        lastZoneNameEn: baseRef.lastZoneNameEn,
        lastZoneNameAr: baseRef.lastZoneNameAr,
        returnWaveLabel: null,
        maxGapMinutes: baseRef.maxGapMinutes,
        gapWindow: baseRef.gapWindow,
        hasLongGap: baseRef.hasLongGap,
        overriddenByCampus,
        classExceptionsCount,
        classExceptionTypes,
        checkinStatus: "NOT_RIDING",
      });
      continue;
    }

    if (appliedCheckin.isEarlyReturnCheckin) {
      earlyReturnCheckinsCount++;
    }

    activeBusRiders.push(baseRef);
    complianceDirectory.push({
      studentId: st.userId,
      universityId: st.user.universityId,
      name: st.user.name,
      arabicName: st.arabicName,
      roomNumber: st.roomNumber,
      residenceStatus: st.residenceStatus,
      programEn: st.program?.nameEn ?? null,
      programAr: st.program?.nameAr ?? null,
      phone: st.phone,
      submitted: true,
      needsTransport: true,
      totalCredits: sched!.totalCredits,
      totalSessions: allEntries.length,
      dayStatus: "BUS_RIDER",
      earliestStartTime: baseRef.earliestStartTime,
      latestEndTime: baseRef.latestEndTime,
      firstBuilding: baseRef.firstBuilding,
      lastBuilding: baseRef.lastBuilding,
      firstZoneNameEn: baseRef.firstZoneNameEn,
      firstZoneNameAr: baseRef.firstZoneNameAr,
      lastZoneNameEn: baseRef.lastZoneNameEn,
      lastZoneNameAr: baseRef.lastZoneNameAr,
      returnWaveLabel: baseRef.returnWaveLabel,
      maxGapMinutes: baseRef.maxGapMinutes,
      gapWindow: baseRef.gapWindow,
      hasLongGap: baseRef.hasLongGap,
      overriddenByCampus,
      classExceptionsCount,
      classExceptionTypes,
      checkinStatus: appliedCheckin.isEarlyReturnCheckin ? "EARLY_RETURN" : null,
    });
  }

  // Build Outbound buckets from activeBusRiders (fixed 2 trips 07:20 & 09:20 in WAVE mode)
  const outboundMap = new Map<
    string,
    { key: string; minute: number; label: string; students: AnalyticsStudentRef[] }
  >();
  if (query.bucketMode === "WAVE") {
    for (const tripMin of effectiveOutboundTrips) {
      outboundMap.set(String(tripMin), {
        key: String(tripMin),
        minute: tripMin,
        label: formatMinuteTo24h(tripMin),
        students: [],
      });
    }
  }
  for (const rider of activeBusRiders) {
    const slot = resolveOutboundTrip(
      rider.earliestStartMinute,
      effectiveOutboundTrips,
      outboundCutoffMinute,
      query.bucketMode,
    );
    const existing = outboundMap.get(slot.key);
    if (existing) existing.students.push(rider);
    else outboundMap.set(slot.key, { ...slot, students: [rider] });
  }
  const outboundBuckets: TransportBucketDto[] = [...outboundMap.values()]
    .sort((a, b) => a.minute - b.minute)
    .map((b) => ({
      key: b.key,
      minute: b.minute,
      label: b.label,
      riderCount: b.students.length,
      longGapCount: b.students.filter((s) => s.hasLongGap).length,
      potentialEarlyReleaseCount: 0,
      allocation: estimateBusAllocation(b.students.length, effectiveBusCapacities),
      zoneBreakdown: buildZoneBreakdown(b.students, [], "OUTBOUND", availableZones),
      assignedBuses: findAssignedBusesForBucket("OUTBOUND", b.minute, resolvedSelectedOutbound),
      students: b.students,
      potentialEarlyReleaseStudents: [],
    }));

  // Build Return buckets from activeBusRiders (including early-return check-ins + passive early-release spillover)
  const returnMap = new Map<
    string,
    {
      key: string;
      minute: number | null;
      label: string;
      students: AnalyticsStudentRef[];
      potentialEarlyReleaseStudents: AnalyticsStudentRef[];
    }
  >();

  // Pre-seed configured waves in WAVE mode so empty waves still appear consistently
  if (query.bucketMode === "WAVE") {
    for (const w of effectiveWaves) {
      const label = formatMinuteTo24h(w);
      returnMap.set(String(w), {
        key: String(w),
        minute: w,
        label,
        students: [],
        potentialEarlyReleaseStudents: [],
      });
    }
  }

  for (const rider of activeBusRiders) {
    const existing = returnMap.get(rider.returnWaveKey);
    if (existing) {
      existing.students.push(rider);
    } else {
      const minuteVal =
        rider.returnWaveKey === AFTER_LAST_WAVE_KEY ? null : Number(rider.returnWaveKey);
      returnMap.set(rider.returnWaveKey, {
        key: rider.returnWaveKey,
        minute: minuteVal !== null && Number.isFinite(minuteVal) ? minuteVal : null,
        label: rider.returnWaveLabel,
        students: [rider],
        potentialEarlyReleaseStudents: [],
      });
    }

    if (rider.earlyReleaseToWaveMinute != null) {
      const spilloverKey = String(rider.earlyReleaseToWaveMinute);
      const targetBucket = returnMap.get(spilloverKey);
      if (targetBucket) {
        targetBucket.potentialEarlyReleaseStudents.push(rider);
      } else {
        returnMap.set(spilloverKey, {
          key: spilloverKey,
          minute: rider.earlyReleaseToWaveMinute,
          label: formatMinuteTo24h(rider.earlyReleaseToWaveMinute),
          students: [],
          potentialEarlyReleaseStudents: [rider],
        });
      }
    }
  }

  const returnBuckets: TransportBucketDto[] = [...returnMap.values()]
    .sort((a, b) => {
      if (a.minute === null && b.minute === null) return 0;
      if (a.minute === null) return 1;
      if (b.minute === null) return -1;
      return a.minute - b.minute;
    })
    .map((b) => ({
      key: b.key,
      minute: b.minute,
      label: b.label,
      riderCount: b.students.length,
      longGapCount: b.students.filter((s) => s.hasLongGap).length,
      potentialEarlyReleaseCount: b.potentialEarlyReleaseStudents.length,
      allocation: estimateBusAllocation(b.students.length, effectiveBusCapacities),
      zoneBreakdown: buildZoneBreakdown(
        b.students,
        b.potentialEarlyReleaseStudents,
        "RETURN",
        availableZones,
      ),
      assignedBuses: findAssignedBusesForBucket("RETURN", b.minute, resolvedSelectedReturn),
      students: b.students,
      potentialEarlyReleaseStudents: b.potentialEarlyReleaseStudents,
    }));

  // Peak return wave
  const nonEmptyReturn = returnBuckets.filter((b) => b.riderCount > 0);
  const peakReturn = nonEmptyReturn.reduce<TransportBucketDto | null>(
    (best, cur) => (!best || cur.riderCount > best.riderCount ? cur : best),
    null,
  );

  // Determine ordered wave columns for the Weekly Matrix
  const matrixWaveCols: Array<{ key: string; label: string; minute: number | null }> =
    query.bucketMode === "WAVE"
      ? [
          ...effectiveWaves.map((w) => ({
            key: String(w),
            label: formatMinuteTo24h(w),
            minute: w as number | null,
          })),
          ...(matrixDays.some((d) => (matrixByDay.get(d)?.returnWaveCounts.get(AFTER_LAST_WAVE_KEY) ?? 0) > 0)
            ? [
                {
                  key: AFTER_LAST_WAVE_KEY,
                  label: `>${formatMinuteTo24h(effectiveWaves[effectiveWaves.length - 1])}`,
                  minute: null,
                },
              ]
            : []),
        ]
      : (() => {
          const allSlotKeys = new Set<number>();
          for (const d of matrixDays) {
            const counts = matrixByDay.get(d)?.returnWaveCounts;
            if (!counts) continue;
            for (const key of counts.keys()) {
              const n = Number(key);
              if (Number.isFinite(n)) allSlotKeys.add(n);
            }
          }
          return [...allSlotKeys]
            .sort((a, b) => a - b)
            .map((m) => ({ key: String(m), label: formatMinuteTo24h(m), minute: m }));
        })();

  const weeklyMatrix: WeeklyMatrixRowDto[] = matrixDays.map((day) => {
    const data = matrixByDay.get(day)!;
    let outboundPeakTime: string | null = null;
    let outboundPeakCount = 0;
    for (const [timeLabel, cnt] of data.outboundCounts.entries()) {
      if (cnt > outboundPeakCount) {
        outboundPeakCount = cnt;
        outboundPeakTime = timeLabel;
      }
    }

    return {
      dayOfWeek: day,
      totalRiders: data.totalRiders,
      longGapCount: data.longGapCount,
      selfTransportCount: data.selfTransportCount,
      outboundPeakTime,
      outboundPeakCount,
      returnWaves: matrixWaveCols.map((col) => {
        const riderCount = data.returnWaveCounts.get(col.key) ?? 0;
        const alloc = estimateBusAllocation(riderCount, effectiveBusCapacities);
        return {
          key: col.key,
          label: col.label,
          riderCount,
          busesNeeded: alloc.busesNeeded,
          status: alloc.status,
        };
      }),
    };
  });

  const compliancePercent =
    totalActiveStudents > 0 ? Math.round((submittedCount / totalActiveStudents) * 100) : 0;
  const totalPotentialEarlyReleaseCount = returnBuckets.reduce(
    (sum, b) => sum + b.potentialEarlyReleaseCount,
    0,
  );

  return {
    activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
    term: toAcademicTermDto(targetTerm),
    transportConfig: transportConfigDto,
    availableZones,
    filters: {
      mode: query.mode,
      dayFilter: query.dayFilter,
      selectedDay: query.selectedDay,
      date: query.date,
      building: query.building,
      zoneId: query.zoneId,
      bucketMode: query.bucketMode,
      outboundTrips: effectiveOutboundTrips,
      outboundCutoffMinute,
      waves: effectiveWaves,
      busCapacities: effectiveBusCapacities,
    },
    availableBuildings,
    activeCampusOverrides,
    classExceptionsSummary: {
      totalCount: classExceptionItems.length,
      cancelledCount: classExceptionCancelledCount,
      onlineCount: classExceptionOnlineCount,
      affectedStudentsCount: classExceptionAffectedStudents.size,
      items: classExceptionItems,
    },
    checkinsSummary: {
      totalCount: optedOutStudents.length + earlyReturnCheckinsCount,
      notRidingCount: optedOutStudents.length,
      earlyReturnCount: earlyReturnCheckinsCount,
    },
    taarudhExamsToday: {
      count: taarudhExamsTodayStudents.length,
      students: taarudhExamsTodayStudents,
    },
    summary: {
      totalActiveStudents,
      submittedCount,
      missingScheduleCount,
      compliancePercent,
      activeBusRidersCount: activeBusRiders.length,
      excludedApprovedLeaveCount: excludedStudents.length,
      notRidingCheckinsCount: optedOutStudents.length,
      earlyReturnCheckinsCount,
      totalPotentialEarlyReleaseCount,
      selfTransportCount,
      dayOffCount,
      longGapRidersCount: activeBusRiders.filter((r) => r.hasLongGap).length,
      peakReturnWave: peakReturn
        ? {
            key: peakReturn.key,
            label: peakReturn.label,
            riderCount: peakReturn.riderCount,
            busesNeeded: peakReturn.allocation.busesNeeded,
            loadPercent: peakReturn.allocation.loadPercent,
            status: peakReturn.allocation.status,
          }
        : null,
    },
    weeklyMatrix,
    outboundBuckets,
    returnBuckets,
    excludedStudents,
    optedOutStudents,
    complianceDirectory,
  };
}

export interface AdminScheduleDashboardSummary {
  activeTerm: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
  } | null;
  totalStudents: number;
  submittedCount: number;
  missingCount: number;
  compliancePercent: number;
  todayDayOfWeek: ScheduleDayOfWeek;
  todayActiveBusRiders: number;
  todayPeakReturnWave: {
    label: string;
    riderCount: number;
    busesNeeded: number;
    status: BusAllocationEstimate["status"];
  } | null;
  todayCampusOverrides: ActiveCampusOverrideDto[];
}

/**
 * Lightweight summary for the Admin Dashboard (`/api/dashboard/admin`) computed for today
 * in `Asia/Riyadh` (including approved permissions on today's date).
 */
export async function getAdminScheduleDashboardSummary(): Promise<AdminScheduleDashboardSummary> {
  const todayIso = todayInRiyadhIso();
  const todayDay = getRiyadhTodayDayOfWeek(false);

  const analytics = await getTransportAnalytics({
    termId: null,
    mode: "DATE",
    dayFilter: todayDay,
    selectedDay: todayDay,
    date: todayIso,
    building: null,
    zoneId: null,
    bucketMode: "WAVE",
    waves: [...DEFAULT_RETURN_WAVES],
    busCapacities: [...DEFAULT_BUS_CAPACITIES],
    hasWavesOverride: false,
    hasBusCapacitiesOverride: false,
  });

  return {
    activeTerm: analytics.activeTerm
      ? {
          id: analytics.activeTerm.id,
          code: analytics.activeTerm.code,
          nameEn: analytics.activeTerm.nameEn,
          nameAr: analytics.activeTerm.nameAr,
        }
      : null,
    totalStudents: analytics.summary.totalActiveStudents,
    submittedCount: analytics.summary.submittedCount,
    missingCount: analytics.summary.missingScheduleCount,
    compliancePercent: analytics.summary.compliancePercent,
    todayDayOfWeek: todayDay,
    todayActiveBusRiders: analytics.summary.activeBusRidersCount,
    todayPeakReturnWave: analytics.summary.peakReturnWave
      ? {
          label: analytics.summary.peakReturnWave.label,
          riderCount: analytics.summary.peakReturnWave.riderCount,
          busesNeeded: analytics.summary.peakReturnWave.busesNeeded,
          status: analytics.summary.peakReturnWave.status,
        }
      : null,
    todayCampusOverrides: analytics.activeCampusOverrides,
  };
}
