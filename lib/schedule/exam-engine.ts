import { formatMinuteTo24h, isOnlineScheduleEntry } from "@/lib/schedule/time";
import {
  DEFAULT_EXAM_OUTBOUND_TRIPS,
  DEFAULT_EXAM_RETURN_WAVES,
  DEFAULT_EXAM_SESSION_CUTOFF_MINUTE,
  formatCourseCodeDisplay,
  normalizeCourseCode,
  type ExamSlotTypeValue,
  type StudentExamOverrideModeValue,
} from "@/lib/schedule/exam-validation";
import {
  resolveBuildingZone,
  type TransportZoneLike,
} from "@/lib/schedule/transport-config-validation";
import {
  estimateBusAllocation,
  matchesBuildingFilter,
  type BusAllocationEstimate,
} from "@/lib/schedule/analytics-validation";

// ─── Pure Types (Client & Server Safe) ──────────────────────────────────────

export interface ScheduleCourseInput {
  courseCode: string | null;
  courseName: string;
  building: string | null;
  campus: string | null;
  isOnline?: boolean | null;
}

export interface ExamMasterLike {
  id: string;
  normalizedCourseCode: string;
  courseCode: string;
  courseNameEn: string | null;
  courseNameAr: string | null;
  faculty: string | null;
  slotType: ExamSlotTypeValue;
  examDate: string; // YYYY-MM-DD
  startMinute: number;
  endMinute: number;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  zoneId: string | null;
  notes: string | null;
}

export interface StudentExamOverrideLike {
  id: string;
  normalizedCourseCode: string;
  courseCode: string;
  courseName: string | null;
  mode: StudentExamOverrideModeValue;
  masterEntryId: string | null;
  examDate: string | null; // YYYY-MM-DD
  startMinute: number | null;
  endMinute: number | null;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  notes: string | null;
}

export type ResolvedExamSource =
  | "MASTER_AUTO"
  | "USE_TAARUDH_MASTER"
  | "CUSTOM_DATE"
  | "NO_EXAM"
  | "UNSCHEDULED";

export interface TaarudhOptionDto {
  masterEntryId: string;
  examDate: string;
  startMinute: number;
  endMinute: number;
  startTime: string;
  endTime: string;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  notes: string | null;
}

export interface ResolvedStudentExamItem {
  normalizedCourseCode: string;
  courseCode: string;
  courseName: string;
  courseNameEn: string | null;
  courseNameAr: string | null;
  faculty: string | null;
  source: ResolvedExamSource;
  overrideId: string | null;
  masterEntryId: string | null;
  slotType: ExamSlotTypeValue | null;
  examDate: string | null;
  startMinute: number | null;
  endMinute: number | null;
  startTime: string | null;
  endTime: string | null;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  zoneId: string | null;
  zoneCode: string | null;
  zoneNameEn: string | null;
  zoneNameAr: string | null;
  notes: string | null;
  hasConflict: boolean;
  conflictingCourseCodes: string[];
  taarudhOption: TaarudhOptionDto | null;
  examSession: 1 | 2 | null;
  stayOnCampusBetweenSessions: boolean;
  recommendedOutboundMinute: number | null;
  recommendedOutboundTime: string | null;
  recommendedReturnMinute: number | null;
  recommendedReturnTime: string | null;
}

export interface ResolveStudentExamsInput {
  scheduleEntries: readonly ScheduleCourseInput[];
  masterEntries: readonly ExamMasterLike[];
  overrides: readonly StudentExamOverrideLike[];
  zones: readonly TransportZoneLike[];
  examSessionCutoffMinute?: number;
  outboundTrips?: readonly number[];
  returnWaves?: readonly number[];
}

export interface ResolveStudentExamsOutput {
  exams: ResolvedStudentExamItem[];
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

/**
 * Pure hybrid exam schedule resolver for a single student:
 * - Deduplicates schedule courses by `normalizeCourseCode(courseCode)`.
 * - Priority per course: `NO_EXAM` -> `USE_TAARUDH_MASTER` -> `CUSTOM_DATE` -> `REGULAR` master -> `UNSCHEDULED`.
 * - Includes extra `CUSTOM_DATE` overrides for courses not present in the PDF timetable.
 * - Detects overlapping exam times on the same `examDate` (`hasConflict`, `conflictingCourseCodes`)
 *   and attaches `taarudhOption` whenever a `TAARUDH` master slot exists for that course.
 * - Attaches dorm bus session recommendations (08:00 / 11:40 outbound, 11:00 / 15:00 return,
 *   plus `stayOnCampusBetweenSessions` when a student has 2 in-person exams on the same date).
 */
export function resolveStudentExamsPure(
  input: ResolveStudentExamsInput,
): ResolveStudentExamsOutput {
  const cutoff = input.examSessionCutoffMinute ?? DEFAULT_EXAM_SESSION_CUTOFF_MINUTE;
  const outboundSlots =
    input.outboundTrips && input.outboundTrips.length >= 2
      ? [input.outboundTrips[0], input.outboundTrips[1]]
      : [DEFAULT_EXAM_OUTBOUND_TRIPS[0], DEFAULT_EXAM_OUTBOUND_TRIPS[1]];
  const returnSlots =
    input.returnWaves && input.returnWaves.length >= 2
      ? [input.returnWaves[0], input.returnWaves[1]]
      : [DEFAULT_EXAM_RETURN_WAVES[0], DEFAULT_EXAM_RETURN_WAVES[1]];

  const zoneById = new Map(input.zones.map((z) => [z.id, z]));

  // 1. Unique courses from student's class schedule
  const courseFromSchedule = new Map<
    string,
    {
      courseCode: string;
      courseName: string;
      building: string | null;
      campus: string | null;
      isOnline: boolean;
    }
  >();
  for (const entry of input.scheduleEntries) {
    if (!entry.courseCode || !entry.courseCode.trim()) continue;
    const norm = normalizeCourseCode(entry.courseCode);
    if (!norm) continue;
    if (!courseFromSchedule.has(norm)) {
      courseFromSchedule.set(norm, {
        courseCode: formatCourseCodeDisplay(entry.courseCode),
        courseName: entry.courseName.trim(),
        building: entry.building,
        campus: entry.campus,
        isOnline: isOnlineScheduleEntry(entry),
      });
    }
  }

  // 2. Index master entries & overrides
  const regularMasterByCode = new Map<string, ExamMasterLike>();
  const taarudhMasterByCode = new Map<string, ExamMasterLike>();
  const masterById = new Map<string, ExamMasterLike>();

  for (const m of input.masterEntries) {
    masterById.set(m.id, m);
    if (m.slotType === "REGULAR") {
      regularMasterByCode.set(m.normalizedCourseCode, m);
    } else if (m.slotType === "TAARUDH") {
      taarudhMasterByCode.set(m.normalizedCourseCode, m);
    }
  }

  const overrideByCode = new Map<string, StudentExamOverrideLike>();
  for (const ov of input.overrides) {
    overrideByCode.set(ov.normalizedCourseCode, ov);
  }

  // 3. Union of course codes: all schedule courses + all override courses
  const allCodes = new Set<string>([
    ...courseFromSchedule.keys(),
    ...overrideByCode.keys(),
  ]);

  const resolved: ResolvedStudentExamItem[] = [];

  for (const normCode of allCodes) {
    const sched = courseFromSchedule.get(normCode) ?? null;
    const ov = overrideByCode.get(normCode) ?? null;
    const regMaster = regularMasterByCode.get(normCode) ?? null;
    const taarudhMaster = taarudhMasterByCode.get(normCode) ?? null;

    const taarudhOption: TaarudhOptionDto | null = taarudhMaster
      ? {
          masterEntryId: taarudhMaster.id,
          examDate: taarudhMaster.examDate,
          startMinute: taarudhMaster.startMinute,
          endMinute: taarudhMaster.endMinute,
          startTime: formatMinuteTo24h(taarudhMaster.startMinute),
          endTime: formatMinuteTo24h(taarudhMaster.endMinute),
          isOnline: taarudhMaster.isOnline,
          building: taarudhMaster.building,
          room: taarudhMaster.room,
          notes: taarudhMaster.notes,
        }
      : null;

    const displayCode =
      ov?.courseCode ||
      regMaster?.courseCode ||
      taarudhMaster?.courseCode ||
      sched?.courseCode ||
      formatCourseCodeDisplay(normCode);

    const courseNameEn = regMaster?.courseNameEn ?? taarudhMaster?.courseNameEn ?? null;
    const courseNameAr = regMaster?.courseNameAr ?? taarudhMaster?.courseNameAr ?? null;
    const courseName =
      ov?.courseName ||
      sched?.courseName ||
      courseNameEn ||
      courseNameAr ||
      displayCode;
    const faculty = regMaster?.faculty ?? taarudhMaster?.faculty ?? null;

    let source: ResolvedExamSource = "UNSCHEDULED";
    let masterEntryId: string | null = null;
    let slotType: ExamSlotTypeValue | null = null;
    let examDate: string | null = null;
    let startMinute: number | null = null;
    let endMinute: number | null = null;
    let isOnline = false;
    let building: string | null = null;
    let room: string | null = null;
    let explicitZoneId: string | null = null;
    let notes: string | null = null;

    if (ov?.mode === "NO_EXAM") {
      source = "NO_EXAM";
      notes = ov.notes;
    } else if (ov?.mode === "USE_TAARUDH_MASTER") {
      const targetMaster =
        (ov.masterEntryId ? masterById.get(ov.masterEntryId) : null) ?? taarudhMaster;
      if (targetMaster) {
        source = "USE_TAARUDH_MASTER";
        masterEntryId = targetMaster.id;
        slotType = targetMaster.slotType;
        examDate = targetMaster.examDate;
        startMinute = targetMaster.startMinute;
        endMinute = targetMaster.endMinute;
        isOnline =
          targetMaster.isOnline ||
          isOnlineScheduleEntry({
            isOnline: targetMaster.isOnline,
            building: targetMaster.building,
            room: targetMaster.room,
          });
        building = targetMaster.building;
        room = targetMaster.room;
        explicitZoneId = targetMaster.zoneId;
        notes = ov.notes ?? targetMaster.notes;
      } else {
        source = "UNSCHEDULED";
        notes = ov.notes;
      }
    } else if (ov?.mode === "CUSTOM_DATE" && ov.examDate && ov.startMinute != null && ov.endMinute != null) {
      source = "CUSTOM_DATE";
      examDate = ov.examDate;
      startMinute = ov.startMinute;
      endMinute = ov.endMinute;
      isOnline =
        ov.isOnline ||
        isOnlineScheduleEntry({
          isOnline: ov.isOnline,
          building: ov.building,
          room: ov.room,
        });
      building = ov.building ?? sched?.building ?? null;
      room = ov.room ?? null;
      notes = ov.notes;
    } else if (regMaster) {
      source = "MASTER_AUTO";
      masterEntryId = regMaster.id;
      slotType = regMaster.slotType;
      examDate = regMaster.examDate;
      startMinute = regMaster.startMinute;
      endMinute = regMaster.endMinute;
      isOnline =
        regMaster.isOnline ||
        isOnlineScheduleEntry({
          isOnline: regMaster.isOnline,
          building: regMaster.building,
          room: regMaster.room,
        });
      building = regMaster.building ?? sched?.building ?? null;
      room = regMaster.room;
      explicitZoneId = regMaster.zoneId;
      notes = regMaster.notes;
    } else {
      source = "UNSCHEDULED";
      isOnline = Boolean(sched?.isOnline);
      building = sched?.building ?? null;
    }

    // Resolve zone for non-online exams
    let resolvedZone: TransportZoneLike | null = null;
    if (!isOnline && source !== "NO_EXAM") {
      if (explicitZoneId && zoneById.has(explicitZoneId)) {
        resolvedZone = zoneById.get(explicitZoneId)!;
      } else {
        resolvedZone = resolveBuildingZone(building, sched?.campus ?? null, input.zones);
      }
    }

    const examSession: 1 | 2 | null =
      examDate && startMinute != null ? (startMinute < cutoff ? 1 : 2) : null;

    resolved.push({
      normalizedCourseCode: normCode,
      courseCode: displayCode,
      courseName,
      courseNameEn,
      courseNameAr,
      faculty,
      source,
      overrideId: ov?.id ?? null,
      masterEntryId,
      slotType,
      examDate,
      startMinute,
      endMinute,
      startTime: startMinute != null ? formatMinuteTo24h(startMinute) : null,
      endTime: endMinute != null ? formatMinuteTo24h(endMinute) : null,
      isOnline,
      building,
      room,
      zoneId: resolvedZone?.id ?? null,
      zoneCode: resolvedZone?.code ?? null,
      zoneNameEn: resolvedZone?.nameEn ?? null,
      zoneNameAr: resolvedZone?.nameAr ?? null,
      notes,
      hasConflict: false,
      conflictingCourseCodes: [],
      taarudhOption,
      examSession,
      stayOnCampusBetweenSessions: false,
      recommendedOutboundMinute: null,
      recommendedOutboundTime: null,
      recommendedReturnMinute: null,
      recommendedReturnTime: null,
    });
  }

  // 4. Detect time overlaps (Ta'arudh) on the same date across scheduled exams
  const scheduled = resolved.filter(
    (e) =>
      e.source !== "NO_EXAM" &&
      e.source !== "UNSCHEDULED" &&
      e.examDate !== null &&
      e.startMinute !== null &&
      e.endMinute !== null,
  );

  for (let i = 0; i < scheduled.length; i++) {
    const a = scheduled[i];
    for (let j = i + 1; j < scheduled.length; j++) {
      const b = scheduled[j];
      if (a.examDate !== b.examDate) continue;
      if (a.startMinute! < b.endMinute! && b.startMinute! < a.endMinute!) {
        a.hasConflict = true;
        b.hasConflict = true;
        if (!a.conflictingCourseCodes.includes(b.courseCode)) {
          a.conflictingCourseCodes.push(b.courseCode);
        }
        if (!b.conflictingCourseCodes.includes(a.courseCode)) {
          b.conflictingCourseCodes.push(a.courseCode);
        }
      }
    }
  }

  // 5. Attach dorm bus recommendations per date (marking stayOnCampusBetweenSessions when S1 & S2 in-person)
  const inPersonByDate = new Map<string, ResolvedStudentExamItem[]>();
  for (const ex of scheduled) {
    if (ex.isOnline || !ex.examDate) continue;
    const arr = inPersonByDate.get(ex.examDate) ?? [];
    arr.push(ex);
    inPersonByDate.set(ex.examDate, arr);
  }

  for (const dayExams of inPersonByDate.values()) {
    const hasS1 = dayExams.some((e) => e.examSession === 1);
    const hasS2 = dayExams.some((e) => e.examSession === 2);
    const staysBetween = hasS1 && hasS2;

    for (const ex of dayExams) {
      ex.stayOnCampusBetweenSessions = staysBetween;
      if (staysBetween) {
        if (ex.examSession === 1) {
          ex.recommendedOutboundMinute = outboundSlots[0];
          ex.recommendedOutboundTime = formatMinuteTo24h(outboundSlots[0]);
          ex.recommendedReturnMinute = null;
          ex.recommendedReturnTime = null;
        } else {
          ex.recommendedOutboundMinute = null;
          ex.recommendedOutboundTime = null;
          ex.recommendedReturnMinute = returnSlots[1];
          ex.recommendedReturnTime = formatMinuteTo24h(returnSlots[1]);
        }
      } else if (ex.examSession === 1) {
        ex.recommendedOutboundMinute = outboundSlots[0];
        ex.recommendedOutboundTime = formatMinuteTo24h(outboundSlots[0]);
        ex.recommendedReturnMinute = returnSlots[0];
        ex.recommendedReturnTime = formatMinuteTo24h(returnSlots[0]);
      } else if (ex.examSession === 2) {
        ex.recommendedOutboundMinute = outboundSlots[1];
        ex.recommendedOutboundTime = formatMinuteTo24h(outboundSlots[1]);
        ex.recommendedReturnMinute = returnSlots[1];
        ex.recommendedReturnTime = formatMinuteTo24h(returnSlots[1]);
      }
    }
  }

  // 6. Sort chronologically (scheduled first, then UNSCHEDULED, then NO_EXAM)
  resolved.sort((a, b) => {
    const aScheduled = a.examDate !== null ? 0 : a.source === "UNSCHEDULED" ? 1 : 2;
    const bScheduled = b.examDate !== null ? 0 : b.source === "UNSCHEDULED" ? 1 : 2;
    if (aScheduled !== bScheduled) return aScheduled - bScheduled;
    if (a.examDate && b.examDate && a.examDate !== b.examDate) {
      return a.examDate.localeCompare(b.examDate);
    }
    if (a.startMinute != null && b.startMinute != null && a.startMinute !== b.startMinute) {
      return a.startMinute - b.startMinute;
    }
    return a.courseCode.localeCompare(b.courseCode);
  });

  const conflictPairCount = resolved.filter((e) => e.hasConflict).length;

  return {
    exams: resolved,
    stats: {
      totalCourses: resolved.length,
      scheduledCount: scheduled.length,
      inPersonCount: scheduled.filter((e) => !e.isOnline).length,
      onlineCount: scheduled.filter((e) => e.isOnline).length,
      unscheduledCount: resolved.filter((e) => e.source === "UNSCHEDULED").length,
      noExamCount: resolved.filter((e) => e.source === "NO_EXAM").length,
      conflictCount: conflictPairCount,
      taarudhUsedCount: resolved.filter((e) => e.source === "USE_TAARUDH_MASTER").length,
    },
  };
}

// ─── Pure 4-Slot Exam Bus Demand Computation (Field Rules) ──────────────────

export interface ExamStudentInput {
  studentId: string;
  universityId: string | null;
  name: string;
  arabicName: string | null;
  roomNumber: string | null;
  residenceStatus: string;
  phone: string | null;
  needsTransport: boolean;
  hasSubmittedSchedule: boolean;
  resolvedExams: readonly ResolvedStudentExamItem[];
  approvedPermission?: {
    id: string;
    permissionType: string;
    status: string;
    destination: string;
    startDate: string;
    endDate: string;
  } | null;
  busCheckin?: {
    id: string;
    status: "NOT_RIDING" | "EARLY_RETURN";
    returnWaveMinute: number | null;
    reason: string | null;
  } | null;
}

export interface ExamRiderRef {
  studentId: string;
  universityId: string | null;
  name: string;
  arabicName: string | null;
  roomNumber: string | null;
  phone: string | null;
  courses: string[];
  courseLabels: string[];
  rooms: string[];
  sessions: Array<1 | 2>;
  stayingBetweenSessions: boolean;
  isOnlineOnly: boolean;
  checkinStatus: "NOT_RIDING" | "EARLY_RETURN" | null;
  zoneId: string | null;
  zoneCode: string | null;
  zoneNameEn: string | null;
  zoneNameAr: string | null;
  building: string | null;
  outboundMinute: number | null;
  outboundTime: string | null;
  returnMinute: number | null;
  returnTime: string | null;
}

export interface ExamZoneBreakdownItem {
  zoneId: string | null;
  zoneCode: string;
  nameEn: string;
  nameAr: string;
  riderCount: number;
}

export interface ExamSlotBucketPure {
  key: string;
  direction: "OUTBOUND" | "RETURN";
  session: 1 | 2;
  minute: number;
  label: string;
  riderCount: number;
  allocation: BusAllocationEstimate;
  zoneBreakdown: ExamZoneBreakdownItem[];
  students: ExamRiderRef[];
}

export interface ComputeExamDateDemandInput {
  date: string;
  students: readonly ExamStudentInput[];
  zones: readonly TransportZoneLike[];
  campusOverrides?: ReadonlyArray<{ type: "SUSPENDED" | "ONLINE_ONLY"; building: string | null }>;
  zoneFilterId?: string | null;
  examSessionCutoffMinute?: number;
  outboundMinutes?: readonly [number, number];
  returnMinutes?: readonly [number, number];
  busCapacities: readonly number[];
}

export interface ComputeExamDateDemandOutput {
  outboundBuckets: ExamSlotBucketPure[];
  returnBuckets: ExamSlotBucketPure[];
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
    totalExamsCount: number;
    inPersonRidersCount: number;
    session1Count: number;
    session2Count: number;
    twoExamsStayCount: number;
    onlineOnlyCount: number;
    selfTransportCount: number;
    excludedPermissionsCount: number;
    optedOutCheckinsCount: number;
  };
}

function buildExamZoneBreakdown(
  students: readonly ExamRiderRef[],
  zones: readonly TransportZoneLike[],
): ExamZoneBreakdownItem[] {
  const orderMap = new Map(zones.map((z) => [z.id, z.sortOrder]));
  const counts = new Map<
    string,
    ExamZoneBreakdownItem & { sortOrder: number }
  >();

  for (const st of students) {
    const mapKey = st.zoneId ?? "__UNASSIGNED__";
    const existing = counts.get(mapKey);
    if (existing) {
      existing.riderCount++;
    } else {
      counts.set(mapKey, {
        zoneId: st.zoneId,
        zoneCode: st.zoneCode ?? "UNASSIGNED",
        nameEn: st.zoneNameEn ?? "Unassigned",
        nameAr: st.zoneNameAr ?? "غير محدد",
        riderCount: 1,
        sortOrder: st.zoneId != null ? (orderMap.get(st.zoneId) ?? 998) : 999,
      });
    }
  }

  return [...counts.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn))
    .map(({ zoneId, zoneCode, nameEn, nameAr, riderCount }) => ({
      zoneId,
      zoneCode,
      nameEn,
      nameAr,
      riderCount,
    }));
}

/**
 * Pure 4-slot deterministic EXAM bus demand engine:
 * - Session 1 only (< cutoff): Outbound 08:00 (S1 zone) & Return 11:00 (S1 zone).
 * - Session 2 only (>= cutoff): Outbound 11:40 (S2 zone) & Return 15:00 (S2 zone).
 * - Both Session 1 & Session 2 in-person on same date: Outbound 08:00 (S1 zone) & Return 15:00 (S2 zone);
 *   NOT counted in Return 11:00 or Outbound 11:40 (`stayingBetweenSessions: true`).
 * - Online exams (`isOnline === true`), `CampusDayOverride`, `Permission`, self-transport, and
 *   `NOT_RIDING` check-ins allocate 0 bus seats.
 */
export function computeExamDateDemandPure(
  input: ComputeExamDateDemandInput,
): ComputeExamDateDemandOutput {
  const cutoff = input.examSessionCutoffMinute ?? DEFAULT_EXAM_SESSION_CUTOFF_MINUTE;
  const outS1Min = input.outboundMinutes?.[0] ?? DEFAULT_EXAM_OUTBOUND_TRIPS[0];
  const outS2Min = input.outboundMinutes?.[1] ?? DEFAULT_EXAM_OUTBOUND_TRIPS[1];
  const retS1Min = input.returnMinutes?.[0] ?? DEFAULT_EXAM_RETURN_WAVES[0];
  const retS2Min = input.returnMinutes?.[1] ?? DEFAULT_EXAM_RETURN_WAVES[1];

  const overrides = input.campusOverrides ?? [];
  const hasWholeCampusOverride = overrides.some((o) => !o.building || !o.building.trim());
  const buildingOverrides = overrides
    .map((o) => o.building?.trim())
    .filter((b): b is string => Boolean(b));

  const outS1Students: ExamRiderRef[] = [];
  const outS2Students: ExamRiderRef[] = [];
  const retS1Students: ExamRiderRef[] = [];
  const retS2Students: ExamRiderRef[] = [];

  const riders: ExamRiderRef[] = [];
  const twoExamsStayStudents: ExamRiderRef[] = [];
  const onlineOnlyStudents: ExamRiderRef[] = [];
  const selfTransportStudents: ExamRiderRef[] = [];
  const excludedPermissions: ComputeExamDateDemandOutput["excludedPermissions"] = [];
  const optedOutCheckins: ComputeExamDateDemandOutput["optedOutCheckins"] = [];

  let totalExamsCount = 0;

  for (const st of input.students) {
    const dayExams = st.resolvedExams.filter(
      (e) =>
        e.examDate === input.date &&
        e.source !== "NO_EXAM" &&
        e.source !== "UNSCHEDULED" &&
        e.startMinute !== null &&
        e.endMinute !== null,
    );
    if (dayExams.length === 0) continue;

    totalExamsCount += dayExams.length;

    // Filter out online & campus-overridden exams
    const inPersonExams = dayExams.filter((e) => {
      if (e.isOnline) return false;
      if (hasWholeCampusOverride) return false;
      if (
        buildingOverrides.length > 0 &&
        buildingOverrides.some((ovB) => matchesBuildingFilter(e.building, ovB))
      ) {
        return false;
      }
      if (input.zoneFilterId && e.zoneId !== input.zoneFilterId) {
        return false;
      }
      return true;
    });

    const onlineExams = dayExams.filter((e) => e.isOnline);

    if (inPersonExams.length === 0) {
      if (onlineExams.length > 0 && !input.zoneFilterId) {
        onlineOnlyStudents.push({
          studentId: st.studentId,
          universityId: st.universityId,
          name: st.name,
          arabicName: st.arabicName,
          roomNumber: st.roomNumber,
          phone: st.phone,
          courses: onlineExams.map((e) => e.courseCode),
          courseLabels: onlineExams.map((e) => `${e.courseCode} (${e.startTime ?? ""})`),
          rooms: [],
          sessions: [...new Set(onlineExams.map((e) => (e.startMinute! < cutoff ? 1 : 2) as 1 | 2))].sort(),
          stayingBetweenSessions: false,
          isOnlineOnly: true,
          checkinStatus: st.busCheckin?.status ?? null,
          zoneId: null,
          zoneCode: null,
          zoneNameEn: null,
          zoneNameAr: null,
          building: onlineExams[0]?.building ?? null,
          outboundMinute: null,
          outboundTime: null,
          returnMinute: null,
          returnTime: null,
        });
      }
      continue;
    }

    const s1Exams = inPersonExams
      .filter((e) => e.startMinute! < cutoff)
      .sort((a, b) => a.startMinute! - b.startMinute!);
    const s2Exams = inPersonExams
      .filter((e) => e.startMinute! >= cutoff)
      .sort((a, b) => a.startMinute! - b.startMinute!);

    const hasS1 = s1Exams.length > 0;
    const hasS2 = s2Exams.length > 0;
    const stayingBetweenSessions = hasS1 && hasS2;

    const firstExam = s1Exams[0] ?? s2Exams[0];
    const lastExam = s2Exams[s2Exams.length - 1] ?? s1Exams[s1Exams.length - 1];

    const sessions: Array<1 | 2> = [];
    if (hasS1) sessions.push(1);
    if (hasS2) sessions.push(2);

    const courses = inPersonExams.map((e) => e.courseCode);
    const courseLabels = inPersonExams.map((e) => `${e.courseCode} (${e.startTime ?? ""})`);
    const rooms = inPersonExams
      .map((e) => [e.building, e.room].filter(Boolean).join(" · "))
      .filter(Boolean);

    const baseRef: ExamRiderRef = {
      studentId: st.studentId,
      universityId: st.universityId,
      name: st.name,
      arabicName: st.arabicName,
      roomNumber: st.roomNumber,
      phone: st.phone,
      courses,
      courseLabels,
      rooms,
      sessions,
      stayingBetweenSessions,
      isOnlineOnly: false,
      checkinStatus: st.busCheckin?.status ?? null,
      zoneId: firstExam.zoneId,
      zoneCode: firstExam.zoneCode,
      zoneNameEn: firstExam.zoneNameEn,
      zoneNameAr: firstExam.zoneNameAr,
      building: firstExam.building,
      outboundMinute: null,
      outboundTime: null,
      returnMinute: null,
      returnTime: null,
    };

    if (!st.needsTransport) {
      selfTransportStudents.push(baseRef);
      continue;
    }

    if (st.approvedPermission) {
      excludedPermissions.push({
        ...baseRef,
        permissionId: st.approvedPermission.id,
        permissionType: st.approvedPermission.permissionType,
        destination: st.approvedPermission.destination,
      });
      continue;
    }

    if (st.busCheckin?.status === "NOT_RIDING") {
      optedOutCheckins.push({
        ...baseRef,
        checkinId: st.busCheckin.id,
        reason: st.busCheckin.reason,
      });
      continue;
    }

    // Determine exact outbound & return slots
    const outboundMinute = hasS1 ? outS1Min : outS2Min;
    let returnMinute = hasS2 ? retS2Min : retS1Min;

    // Honor EARLY_RETURN check-in if targeting one of the return waves
    if (
      st.busCheckin?.status === "EARLY_RETURN" &&
      st.busCheckin.returnWaveMinute != null
    ) {
      returnMinute =
        st.busCheckin.returnWaveMinute <= retS1Min ? retS1Min : retS2Min;
    }

    const outboundRef: ExamRiderRef = {
      ...baseRef,
      zoneId: firstExam.zoneId,
      zoneCode: firstExam.zoneCode,
      zoneNameEn: firstExam.zoneNameEn,
      zoneNameAr: firstExam.zoneNameAr,
      building: firstExam.building,
      outboundMinute,
      outboundTime: formatMinuteTo24h(outboundMinute),
      returnMinute,
      returnTime: formatMinuteTo24h(returnMinute),
    };

    const returnRef: ExamRiderRef = {
      ...outboundRef,
      zoneId: lastExam.zoneId,
      zoneCode: lastExam.zoneCode,
      zoneNameEn: lastExam.zoneNameEn,
      zoneNameAr: lastExam.zoneNameAr,
      building: lastExam.building,
    };

    riders.push(outboundRef);
    if (stayingBetweenSessions) {
      twoExamsStayStudents.push(outboundRef);
    }

    if (outboundMinute === outS1Min) {
      outS1Students.push(outboundRef);
    } else {
      outS2Students.push(outboundRef);
    }

    if (returnMinute === retS1Min) {
      retS1Students.push(returnRef);
    } else {
      retS2Students.push(returnRef);
    }
  }

  const outboundBuckets: ExamSlotBucketPure[] = [
    {
      key: `OUTBOUND_${outS1Min}`,
      direction: "OUTBOUND",
      session: 1,
      minute: outS1Min,
      label: formatMinuteTo24h(outS1Min),
      riderCount: outS1Students.length,
      allocation: estimateBusAllocation(outS1Students.length, input.busCapacities),
      zoneBreakdown: buildExamZoneBreakdown(outS1Students, input.zones),
      students: outS1Students,
    },
    {
      key: `OUTBOUND_${outS2Min}`,
      direction: "OUTBOUND",
      session: 2,
      minute: outS2Min,
      label: formatMinuteTo24h(outS2Min),
      riderCount: outS2Students.length,
      allocation: estimateBusAllocation(outS2Students.length, input.busCapacities),
      zoneBreakdown: buildExamZoneBreakdown(outS2Students, input.zones),
      students: outS2Students,
    },
  ];

  const returnBuckets: ExamSlotBucketPure[] = [
    {
      key: `RETURN_${retS1Min}`,
      direction: "RETURN",
      session: 1,
      minute: retS1Min,
      label: formatMinuteTo24h(retS1Min),
      riderCount: retS1Students.length,
      allocation: estimateBusAllocation(retS1Students.length, input.busCapacities),
      zoneBreakdown: buildExamZoneBreakdown(retS1Students, input.zones),
      students: retS1Students,
    },
    {
      key: `RETURN_${retS2Min}`,
      direction: "RETURN",
      session: 2,
      minute: retS2Min,
      label: formatMinuteTo24h(retS2Min),
      riderCount: retS2Students.length,
      allocation: estimateBusAllocation(retS2Students.length, input.busCapacities),
      zoneBreakdown: buildExamZoneBreakdown(retS2Students, input.zones),
      students: retS2Students,
    },
  ];

  return {
    outboundBuckets,
    returnBuckets,
    riders,
    twoExamsStayStudents,
    onlineOnlyStudents,
    selfTransportStudents,
    excludedPermissions,
    optedOutCheckins,
    summary: {
      totalExamsCount,
      inPersonRidersCount: riders.length,
      session1Count: outS1Students.length,
      session2Count: outS2Students.length,
      twoExamsStayCount: twoExamsStayStudents.length,
      onlineOnlyCount: onlineOnlyStudents.length,
      selfTransportCount: selfTransportStudents.length,
      excludedPermissionsCount: excludedPermissions.length,
      optedOutCheckinsCount: optedOutCheckins.length,
    },
  };
}
