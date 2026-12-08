import prisma from "@/lib/prisma";
import { notFound } from "@/lib/server/http";
import {
  formatMinuteTo24h,
  getRiyadhTodayIsoDate,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import {
  DEFAULT_BUS_CAPACITIES,
  getRiyadhDateRange,
  parseRiyadhDateToDayOfWeek,
} from "@/lib/schedule/analytics-validation";
import {
  DEFAULT_EXAM_OUTBOUND_TRIPS,
  DEFAULT_EXAM_RETURN_WAVES,
  getDatesWithCustomExamTrips,
  resolveExamTripsForDate,
  type ExamSlotTypeValue,
  type StudentExamOverrideModeValue,
} from "@/lib/schedule/exam-validation";
import {
  computeExamDateDemandPure,
  resolveStudentExamsPure,
  type ExamMasterLike,
  type ExamRiderRef,
  type ExamSlotBucketPure,
  type ExamStudentInput,
  type ResolvedStudentExamItem,
  type StudentExamOverrideLike,
} from "@/lib/schedule/exam-engine";
import { formatIsoDateOnly } from "@/lib/server/permissions";
import { formatDateOnlyUtc, toAcademicTermDto } from "@/lib/server/schedules";
import {
  ensureDefaultTransportSetup,
  toTransportConfigDto,
  toTransportZoneDto,
  type TransportConfigDto,
  type TransportTripWithAssignments,
  type TransportZoneDto,
} from "@/lib/server/transport-config";
import type {
  ActiveCampusOverrideDto,
  AssignedBusSummaryDto,
} from "@/lib/server/transport-analytics";
import type { Prisma } from "@/prisma/generated/prisma/client";

// ─── Prisma Includes & DTOs ─────────────────────────────────────────────────

export const examMasterInclude = {
  zone: true,
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.ExamMasterEntryInclude;

export type ExamMasterWithRelations = Prisma.ExamMasterEntryGetPayload<{
  include: typeof examMasterInclude;
}>;

export interface ExamMasterEntryDto {
  id: string;
  termId: string;
  normalizedCourseCode: string;
  courseCode: string;
  courseNameEn: string | null;
  courseNameAr: string | null;
  faculty: string | null;
  slotType: ExamSlotTypeValue;
  examDate: string;
  startMinute: number;
  endMinute: number;
  startTime: string;
  endTime: string;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  zoneId: string | null;
  zone: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
  } | null;
  notes: string | null;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentExamOverrideDto {
  id: string;
  studentId: string;
  termId: string;
  normalizedCourseCode: string;
  courseCode: string;
  courseName: string | null;
  mode: StudentExamOverrideModeValue;
  masterEntryId: string | null;
  examDate: string | null;
  startMinute: number | null;
  endMinute: number | null;
  startTime: string | null;
  endTime: string | null;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toExamMasterEntryDto(entry: ExamMasterWithRelations): ExamMasterEntryDto {
  return {
    id: entry.id,
    termId: entry.termId,
    normalizedCourseCode: entry.normalizedCourseCode,
    courseCode: entry.courseCode,
    courseNameEn: entry.courseNameEn,
    courseNameAr: entry.courseNameAr,
    faculty: entry.faculty,
    slotType: entry.slotType,
    examDate: formatDateOnlyUtc(entry.examDate),
    startMinute: entry.startMinute,
    endMinute: entry.endMinute,
    startTime: formatMinuteTo24h(entry.startMinute),
    endTime: formatMinuteTo24h(entry.endMinute),
    isOnline: entry.isOnline,
    building: entry.building,
    room: entry.room,
    zoneId: entry.zoneId,
    zone: entry.zone
      ? {
          id: entry.zone.id,
          code: entry.zone.code,
          nameEn: entry.zone.nameEn,
          nameAr: entry.zone.nameAr,
        }
      : null,
    notes: entry.notes,
    createdBy: entry.createdBy,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export function toStudentExamOverrideDto(
  ov: {
    id: string;
    studentId: string;
    termId: string;
    normalizedCourseCode: string;
    courseCode: string;
    courseName: string | null;
    mode: StudentExamOverrideModeValue;
    masterEntryId: string | null;
    examDate: Date | null;
    startMinute: number | null;
    endMinute: number | null;
    isOnline: boolean;
    building: string | null;
    room: string | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
): StudentExamOverrideDto {
  return {
    id: ov.id,
    studentId: ov.studentId,
    termId: ov.termId,
    normalizedCourseCode: ov.normalizedCourseCode,
    courseCode: ov.courseCode,
    courseName: ov.courseName,
    mode: ov.mode,
    masterEntryId: ov.masterEntryId,
    examDate: ov.examDate ? formatDateOnlyUtc(ov.examDate) : null,
    startMinute: ov.startMinute,
    endMinute: ov.endMinute,
    startTime: ov.startMinute != null ? formatMinuteTo24h(ov.startMinute) : null,
    endTime: ov.endMinute != null ? formatMinuteTo24h(ov.endMinute) : null,
    isOnline: ov.isOnline,
    building: ov.building,
    room: ov.room,
    notes: ov.notes,
    createdAt: ov.createdAt.toISOString(),
    updatedAt: ov.updatedAt.toISOString(),
  };
}

function toMasterLike(entry: {
  id: string;
  normalizedCourseCode: string;
  courseCode: string;
  courseNameEn: string | null;
  courseNameAr: string | null;
  faculty: string | null;
  slotType: ExamSlotTypeValue;
  examDate: Date;
  startMinute: number;
  endMinute: number;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  zoneId: string | null;
  notes: string | null;
}): ExamMasterLike {
  return {
    id: entry.id,
    normalizedCourseCode: entry.normalizedCourseCode,
    courseCode: entry.courseCode,
    courseNameEn: entry.courseNameEn,
    courseNameAr: entry.courseNameAr,
    faculty: entry.faculty,
    slotType: entry.slotType,
    examDate: formatDateOnlyUtc(entry.examDate),
    startMinute: entry.startMinute,
    endMinute: entry.endMinute,
    isOnline: entry.isOnline,
    building: entry.building,
    room: entry.room,
    zoneId: entry.zoneId,
    notes: entry.notes,
  };
}

function toOverrideLike(ov: {
  id: string;
  normalizedCourseCode: string;
  courseCode: string;
  courseName: string | null;
  mode: StudentExamOverrideModeValue;
  masterEntryId: string | null;
  examDate: Date | null;
  startMinute: number | null;
  endMinute: number | null;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  notes: string | null;
}): StudentExamOverrideLike {
  return {
    id: ov.id,
    normalizedCourseCode: ov.normalizedCourseCode,
    courseCode: ov.courseCode,
    courseName: ov.courseName,
    mode: ov.mode,
    masterEntryId: ov.masterEntryId,
    examDate: ov.examDate ? formatDateOnlyUtc(ov.examDate) : null,
    startMinute: ov.startMinute,
    endMinute: ov.endMinute,
    isOnline: ov.isOnline,
    building: ov.building,
    room: ov.room,
    notes: ov.notes,
  };
}

export async function resolveTargetTerm(termId?: string | null) {
  if (termId) {
    const found = await prisma.academicTerm.findUnique({ where: { id: termId } });
    if (!found) throw notFound("Academic term not found");
    return found;
  }
  return prisma.academicTerm.findFirst({ where: { isActive: true } });
}

// ─── Student Exam Schedule Resolver (DB-backed) ─────────────────────────────

export interface StudentExamScheduleResponse {
  term: ReturnType<typeof toAcademicTermDto> | null;
  activeMode: "REGULAR" | "EXAM" | "BREAK";
  needsTransport: boolean;
  hasSchedule: boolean;
  exams: ResolvedStudentExamItem[];
  nextExam: ResolvedStudentExamItem | null;
  stats: {
    totalCourses: number;
    scheduledCount: number;
    inPersonCount: number;
    onlineCount: number;
    unscheduledCount: number;
    noExamCount: number;
    conflictCount: number;
    taarudhUsedCount: number;
  };
}

export async function resolveStudentExamSchedule(
  studentId: string,
  termId?: string | null,
): Promise<StudentExamScheduleResponse> {
  const [term, setup] = await Promise.all([
    resolveTargetTerm(termId),
    ensureDefaultTransportSetup(),
  ]);

  if (!term) {
    return {
      term: null,
      activeMode: setup.config.activeMode,
      needsTransport: false,
      hasSchedule: false,
      exams: [],
      nextExam: null,
      stats: {
        totalCourses: 0,
        scheduledCount: 0,
        inPersonCount: 0,
        onlineCount: 0,
        unscheduledCount: 0,
        noExamCount: 0,
        conflictCount: 0,
        taarudhUsedCount: 0,
      },
    };
  }

  const [schedule, masterRows, overrideRows] = await Promise.all([
    prisma.studentSchedule.findUnique({
      where: { studentId_termId: { studentId, termId: term.id } },
      select: {
        id: true,
        needsTransport: true,
        entries: {
          select: {
            courseCode: true,
            courseName: true,
            building: true,
            campus: true,
            isOnline: true,
          },
        },
      },
    }),
    prisma.examMasterEntry.findMany({
      where: { termId: term.id },
      orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
    }),
    prisma.studentExamOverride.findMany({
      where: { studentId, termId: term.id },
      orderBy: [{ createdAt: "asc" }],
    }),
  ]);

  const examDefaultOutbound = [
    ...new Set(
      setup.trips
        .filter((t) => t.mode === "EXAM" && t.isActive && t.direction === "OUTBOUND" && !t.specificDate)
        .map((t) => t.departureMinute),
    ),
  ].sort((a, b) => a - b);
  const examDefaultReturn = [
    ...new Set(
      setup.trips
        .filter((t) => t.mode === "EXAM" && t.isActive && t.direction === "RETURN" && !t.specificDate)
        .map((t) => t.departureMinute),
    ),
  ].sort((a, b) => a - b);

  const resolved = resolveStudentExamsPure({
    scheduleEntries: schedule?.entries ?? [],
    masterEntries: masterRows.map(toMasterLike),
    overrides: overrideRows.map(toOverrideLike),
    zones: setup.zones,
    examSessionCutoffMinute: setup.config.examSessionCutoffMinute,
    outboundTrips:
      examDefaultOutbound.length >= 2 ? examDefaultOutbound : DEFAULT_EXAM_OUTBOUND_TRIPS,
    returnWaves:
      examDefaultReturn.length >= 2 ? examDefaultReturn : DEFAULT_EXAM_RETURN_WAVES,
  });

  const todayIso = getRiyadhTodayIsoDate();
  const nextExam =
    resolved.exams.find(
      (e) =>
        e.examDate !== null &&
        e.examDate >= todayIso &&
        e.source !== "NO_EXAM" &&
        e.source !== "UNSCHEDULED",
    ) ?? null;

  return {
    term: toAcademicTermDto(term),
    activeMode: setup.config.activeMode,
    needsTransport: Boolean(schedule?.needsTransport),
    hasSchedule: Boolean(schedule && schedule.entries.length > 0),
    exams: resolved.exams,
    nextExam,
    stats: resolved.stats,
  };
}

// ─── Exam Transport Analytics Engine (Admin & Staff) ────────────────────────

export interface ExamDateOverviewItemDto {
  date: string;
  dayOfWeek: ScheduleDayOfWeek;
  totalExamsCount: number;
  inPersonRidersCount: number;
  session1Count: number;
  session2Count: number;
  twoExamsStayCount: number;
  onlineOnlyCount: number;
  hasDateTripOverride: boolean;
}

export interface ExamSlotBucketDto extends ExamSlotBucketPure {
  assignedBuses: AssignedBusSummaryDto[];
}

export interface ExamTransportAnalyticsResponse {
  term: ReturnType<typeof toAcademicTermDto> | null;
  transportConfig: TransportConfigDto;
  availableZones: TransportZoneDto[];
  selectedDate: string | null;
  selectedDayOfWeek: ScheduleDayOfWeek | null;
  zoneId: string | null;
  isOutboundDateOverride: boolean;
  isReturnDateOverride: boolean;
  examDatesOverview: ExamDateOverviewItemDto[];
  activeCampusOverrides: ActiveCampusOverrideDto[];
  outboundBuckets: ExamSlotBucketDto[];
  returnBuckets: ExamSlotBucketDto[];
  riders: ExamRiderRef[];
  twoExamsStayStudents: ExamRiderRef[];
  onlineOnlyStudents: ExamRiderRef[];
  selfTransportStudents: ExamRiderRef[];
  excludedPermissions: Array<
    ExamRiderRef & {
      permissionId: string;
      permissionType: string;
      destination: string;
    }
  >;
  optedOutCheckins: Array<ExamRiderRef & { checkinId: string; reason: string | null }>;
  summary: {
    totalActiveStudents: number;
    totalExamsCount: number;
    inPersonRidersCount: number;
    session1Count: number;
    session2Count: number;
    twoExamsStayCount: number;
    onlineOnlyCount: number;
    selfTransportCount: number;
    excludedPermissionsCount: number;
    optedOutCheckinsCount: number;
    unscheduledStudentsCount: number;
  };
}

function findAssignedExamBuses(
  minute: number,
  resolvedTrips: readonly TransportTripWithAssignments[],
): AssignedBusSummaryDto[] {
  const matching = resolvedTrips.filter((t) => t.departureMinute === minute);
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

export async function getExamTransportAnalytics(opts: {
  termId?: string | null;
  date?: string | null;
  zoneId?: string | null;
  lang?: "en" | "ar";
}): Promise<ExamTransportAnalyticsResponse> {
  const [term, setup] = await Promise.all([
    resolveTargetTerm(opts.termId),
    ensureDefaultTransportSetup(),
  ]);

  const transportConfig = toTransportConfigDto(setup.config);
  const availableZones = setup.zones.map(toTransportZoneDto);

  if (opts.zoneId && !setup.zones.some((z) => z.id === opts.zoneId)) {
    throw notFound("Transport zone not found");
  }

  if (!term) {
    return {
      term: null,
      transportConfig,
      availableZones,
      selectedDate: null,
      selectedDayOfWeek: null,
      zoneId: opts.zoneId ?? null,
      isOutboundDateOverride: false,
      isReturnDateOverride: false,
      examDatesOverview: [],
      activeCampusOverrides: [],
      outboundBuckets: [],
      returnBuckets: [],
      riders: [],
      twoExamsStayStudents: [],
      onlineOnlyStudents: [],
      selfTransportStudents: [],
      excludedPermissions: [],
      optedOutCheckins: [],
      summary: {
        totalActiveStudents: 0,
        totalExamsCount: 0,
        inPersonRidersCount: 0,
        session1Count: 0,
        session2Count: 0,
        twoExamsStayCount: 0,
        onlineOnlyCount: 0,
        selfTransportCount: 0,
        excludedPermissionsCount: 0,
        optedOutCheckinsCount: 0,
        unscheduledStudentsCount: 0,
      },
    };
  }

  const [students, masterRows, allOverrides] = await Promise.all([
    prisma.student.findMany({
      where: { academicStatus: "ACTIVE" },
      select: {
        userId: true,
        arabicName: true,
        roomNumber: true,
        residenceStatus: true,
        phone: true,
        user: { select: { name: true, universityId: true } },
        schedules: {
          where: { termId: term.id },
          take: 1,
          select: {
            id: true,
            needsTransport: true,
            entries: {
              select: {
                courseCode: true,
                courseName: true,
                building: true,
                campus: true,
                isOnline: true,
              },
            },
          },
        },
      },
      orderBy: [{ user: { name: "asc" } }],
    }),
    prisma.examMasterEntry.findMany({
      where: { termId: term.id },
      orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
    }),
    prisma.studentExamOverride.findMany({
      where: { termId: term.id },
    }),
  ]);

  const masterLikes = masterRows.map(toMasterLike);
  const overridesByStudent = new Map<string, StudentExamOverrideLike[]>();
  for (const ov of allOverrides) {
    const arr = overridesByStudent.get(ov.studentId) ?? [];
    arr.push(toOverrideLike(ov));
    overridesByStudent.set(ov.studentId, arr);
  }

  // Collect all distinct active exam dates across master & student overrides
  const allExamDateSet = new Set<string>();
  for (const m of masterLikes) allExamDateSet.add(m.examDate);
  for (const ov of allOverrides) {
    if (ov.mode === "CUSTOM_DATE" && ov.examDate) {
      allExamDateSet.add(formatDateOnlyUtc(ov.examDate));
    }
  }
  if (opts.date && getRiyadhDateRange(opts.date)) {
    allExamDateSet.add(opts.date);
  }
  const allExamDates = [...allExamDateSet].sort();

  // Select target date: explicit param -> nearest exam date >= today (Riyadh) -> first exam date
  const todayIso = getRiyadhTodayIsoDate();
  const selectedDate =
    opts.date && getRiyadhDateRange(opts.date)
      ? opts.date
      : allExamDates.find((d) => d >= todayIso) ?? allExamDates[0] ?? null;

  const selectedRange = selectedDate ? getRiyadhDateRange(selectedDate) : null;

  const busCapacities = setup.buses.filter((b) => b.isActive).map((b) => b.capacity);
  const effectiveBusCapacities =
    busCapacities.length > 0 ? busCapacities : [...DEFAULT_BUS_CAPACITIES];

  // Resolve each active student's exam list once
  const resolvedByStudent = new Map<string, ResolvedStudentExamItem[]>();
  let unscheduledStudentsCount = 0;

  for (const st of students) {
    const sched = st.schedules[0] ?? null;
    const res = resolveStudentExamsPure({
      scheduleEntries: sched?.entries ?? [],
      masterEntries: masterLikes,
      overrides: overridesByStudent.get(st.userId) ?? [],
      zones: setup.zones,
      examSessionCutoffMinute: setup.config.examSessionCutoffMinute,
    });
    resolvedByStudent.set(st.userId, res.exams);
    if (res.stats.unscheduledCount > 0) {
      unscheduledStudentsCount++;
    }
  }

  // Fetch permissions, campus overrides, and bus check-ins covering all exam dates (single batch)
  const dateObjects = allExamDates
    .map((d) => getRiyadhDateRange(d)?.dateOnlyUtc)
    .filter((d): d is Date => Boolean(d));

  const minDateUtc = dateObjects.length > 0 ? dateObjects[0] : null;
  const maxDateUtc = dateObjects.length > 0 ? dateObjects[dateObjects.length - 1] : null;

  const [permissions, campusOverrides, busCheckins] =
    minDateUtc && maxDateUtc
      ? await Promise.all([
          prisma.permission.findMany({
            where: {
              status: { in: ["APPROVED", "ACTIVE"] },
              startDate: { lte: maxDateUtc },
              endDate: { gte: minDateUtc },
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
          }),
          prisma.campusDayOverride.findMany({
            where: {
              termId: term.id,
              date: { in: dateObjects },
            },
            orderBy: [{ date: "asc" }, { createdAt: "asc" }],
          }),
          prisma.studentBusCheckin.findMany({
            where: {
              termId: term.id,
              date: { in: dateObjects },
            },
            select: {
              id: true,
              studentId: true,
              date: true,
              status: true,
              returnWaveMinute: true,
              reason: true,
            },
          }),
        ])
      : [[], [], []];

  const examTrips = setup.trips.filter((t) => t.mode === "EXAM" && t.isActive);
  const customExamDatesSet = new Set(getDatesWithCustomExamTrips(examTrips));

  const buildInputsForDate = (isoDate: string): ExamStudentInput[] => {
    const permsOnDate = new Map<string, (typeof permissions)[number]>();
    for (const p of permissions) {
      const startIso = formatIsoDateOnly(p.startDate);
      const endIso = formatIsoDateOnly(p.endDate);
      if (startIso <= isoDate && endIso >= isoDate) {
        permsOnDate.set(p.studentId, p);
      }
    }

    const checkinsOnDate = new Map<string, (typeof busCheckins)[number]>();
    for (const c of busCheckins) {
      if (formatDateOnlyUtc(c.date) === isoDate) {
        checkinsOnDate.set(c.studentId, c);
      }
    }

    return students.map((st) => {
      const sched = st.schedules[0] ?? null;
      const perm = permsOnDate.get(st.userId);
      const checkin = checkinsOnDate.get(st.userId);
      return {
        studentId: st.userId,
        universityId: st.user.universityId,
        name: st.user.name,
        arabicName: st.arabicName,
        roomNumber: st.roomNumber,
        residenceStatus: st.residenceStatus,
        phone: st.phone,
        needsTransport: sched ? sched.needsTransport : true,
        hasSubmittedSchedule: Boolean(sched && sched.entries.length > 0),
        resolvedExams: resolvedByStudent.get(st.userId) ?? [],
        approvedPermission: perm
          ? {
              id: perm.id,
              permissionType: perm.permissionType,
              status: perm.status,
              destination: perm.destination || perm.overnightAddress || "",
              startDate: formatIsoDateOnly(perm.startDate),
              endDate: formatIsoDateOnly(perm.endDate),
            }
          : null,
        busCheckin: checkin
          ? {
              id: checkin.id,
              status: checkin.status,
              returnWaveMinute: checkin.returnWaveMinute,
              reason: checkin.reason,
            }
          : null,
      };
    });
  };

  // Compute overview across all exam dates chronologically
  const examDatesOverview: ExamDateOverviewItemDto[] = allExamDates.map((isoDate) => {
    const overridesForDate = campusOverrides
      .filter((o) => formatDateOnlyUtc(o.date) === isoDate)
      .map((o) => ({ type: o.type, building: o.building }));

    const dayOutTrips = resolveExamTripsForDate(examTrips, isoDate, "OUTBOUND").trips;
    const dayRetTrips = resolveExamTripsForDate(examTrips, isoDate, "RETURN").trips;
    const outMins: [number, number] =
      dayOutTrips.length >= 2
        ? [dayOutTrips[0].departureMinute, dayOutTrips[1].departureMinute]
        : [DEFAULT_EXAM_OUTBOUND_TRIPS[0], DEFAULT_EXAM_OUTBOUND_TRIPS[1]];
    const retMins: [number, number] =
      dayRetTrips.length >= 2
        ? [dayRetTrips[0].departureMinute, dayRetTrips[1].departureMinute]
        : [DEFAULT_EXAM_RETURN_WAVES[0], DEFAULT_EXAM_RETURN_WAVES[1]];

    const res = computeExamDateDemandPure({
      date: isoDate,
      students: buildInputsForDate(isoDate),
      zones: setup.zones,
      campusOverrides: overridesForDate,
      zoneFilterId: opts.zoneId ?? null,
      examSessionCutoffMinute: setup.config.examSessionCutoffMinute,
      outboundMinutes: outMins,
      returnMinutes: retMins,
      busCapacities: effectiveBusCapacities,
    });

    return {
      date: isoDate,
      dayOfWeek: parseRiyadhDateToDayOfWeek(isoDate) ?? "SUNDAY",
      totalExamsCount: res.summary.totalExamsCount,
      inPersonRidersCount: res.summary.inPersonRidersCount,
      session1Count: res.summary.session1Count,
      session2Count: res.summary.session2Count,
      twoExamsStayCount: res.summary.twoExamsStayCount,
      onlineOnlyCount: res.summary.onlineOnlyCount,
      hasDateTripOverride: customExamDatesSet.has(isoDate),
    };
  });

  if (!selectedDate || !selectedRange) {
    return {
      term: toAcademicTermDto(term),
      transportConfig,
      availableZones,
      selectedDate: null,
      selectedDayOfWeek: null,
      zoneId: opts.zoneId ?? null,
      isOutboundDateOverride: false,
      isReturnDateOverride: false,
      examDatesOverview,
      activeCampusOverrides: [],
      outboundBuckets: [],
      returnBuckets: [],
      riders: [],
      twoExamsStayStudents: [],
      onlineOnlyStudents: [],
      selfTransportStudents: [],
      excludedPermissions: [],
      optedOutCheckins: [],
      summary: {
        totalActiveStudents: students.length,
        totalExamsCount: 0,
        inPersonRidersCount: 0,
        session1Count: 0,
        session2Count: 0,
        twoExamsStayCount: 0,
        onlineOnlyCount: 0,
        selfTransportCount: 0,
        excludedPermissionsCount: 0,
        optedOutCheckinsCount: 0,
        unscheduledStudentsCount,
      },
    };
  }

  const resolvedSelectedOutbound = resolveExamTripsForDate(examTrips, selectedDate, "OUTBOUND");
  const resolvedSelectedReturn = resolveExamTripsForDate(examTrips, selectedDate, "RETURN");

  const outMins: [number, number] =
    resolvedSelectedOutbound.trips.length >= 2
      ? [
          resolvedSelectedOutbound.trips[0].departureMinute,
          resolvedSelectedOutbound.trips[1].departureMinute,
        ]
      : [DEFAULT_EXAM_OUTBOUND_TRIPS[0], DEFAULT_EXAM_OUTBOUND_TRIPS[1]];
  const retMins: [number, number] =
    resolvedSelectedReturn.trips.length >= 2
      ? [
          resolvedSelectedReturn.trips[0].departureMinute,
          resolvedSelectedReturn.trips[1].departureMinute,
        ]
      : [DEFAULT_EXAM_RETURN_WAVES[0], DEFAULT_EXAM_RETURN_WAVES[1]];

  const selectedCampusOverrides: ActiveCampusOverrideDto[] = campusOverrides
    .filter((o) => formatDateOnlyUtc(o.date) === selectedDate)
    .map((ov) => ({
      id: ov.id,
      termId: ov.termId,
      date: formatDateOnlyUtc(ov.date),
      type: ov.type,
      building: ov.building,
      titleEn: ov.titleEn,
      titleAr: ov.titleAr,
      notes: ov.notes,
    }));

  const selectedDetail = computeExamDateDemandPure({
    date: selectedDate,
    students: buildInputsForDate(selectedDate),
    zones: setup.zones,
    campusOverrides: selectedCampusOverrides.map((o) => ({
      type: o.type,
      building: o.building,
    })),
    zoneFilterId: opts.zoneId ?? null,
    examSessionCutoffMinute: setup.config.examSessionCutoffMinute,
    outboundMinutes: outMins,
    returnMinutes: retMins,
    busCapacities: effectiveBusCapacities,
  });

  const outboundBuckets: ExamSlotBucketDto[] = selectedDetail.outboundBuckets.map((b) => ({
    ...b,
    assignedBuses: findAssignedExamBuses(b.minute, resolvedSelectedOutbound.trips),
  }));
  const returnBuckets: ExamSlotBucketDto[] = selectedDetail.returnBuckets.map((b) => ({
    ...b,
    assignedBuses: findAssignedExamBuses(b.minute, resolvedSelectedReturn.trips),
  }));

  return {
    term: toAcademicTermDto(term),
    transportConfig,
    availableZones,
    selectedDate,
    selectedDayOfWeek: selectedRange.dayOfWeek,
    zoneId: opts.zoneId ?? null,
    isOutboundDateOverride: resolvedSelectedOutbound.isDateOverride,
    isReturnDateOverride: resolvedSelectedReturn.isDateOverride,
    examDatesOverview,
    activeCampusOverrides: selectedCampusOverrides,
    outboundBuckets,
    returnBuckets,
    riders: selectedDetail.riders,
    twoExamsStayStudents: selectedDetail.twoExamsStayStudents,
    onlineOnlyStudents: selectedDetail.onlineOnlyStudents,
    selfTransportStudents: selectedDetail.selfTransportStudents,
    excludedPermissions: selectedDetail.excludedPermissions,
    optedOutCheckins: selectedDetail.optedOutCheckins,
    summary: {
      totalActiveStudents: students.length,
      ...selectedDetail.summary,
      unscheduledStudentsCount,
    },
  };
}
