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
  DEFAULT_BUS_CAPACITIES,
  DEFAULT_RETURN_WAVES,
  estimateBusAllocation,
  getRiyadhDateRange,
  getRiyadhTodayDayOfWeek,
  isOnlineScheduleEntry,
  matchesBuildingFilter,
  normalizeBuildingKey,
  resolveOutboundSlot,
  resolveReturnBucket,
  type BusAllocationEstimate,
  type ParsedTransportAnalyticsQuery,
} from "@/lib/schedule/analytics-validation";
import { formatIsoDateOnly, todayInRiyadhIso } from "@/lib/server/permissions";
import { toAcademicTermDto } from "@/lib/server/schedules";

export {
  AFTER_LAST_WAVE_KEY,
  aggregateStudentDayEntries,
  isOnlineScheduleEntry,
  matchesBuildingFilter,
  resolveOutboundSlot,
  resolveReturnBucket,
};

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
  maxGapMinutes: number;
  gapWindow: string | null;
  hasLongGap: boolean;
  returnWaveKey: string;
  returnWaveLabel: string;
  sessionCount: number;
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
  allocation: BusAllocationEstimate;
  students: AnalyticsStudentRef[];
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
  returnWaveLabel: string | null;
  maxGapMinutes: number;
  gapWindow: string | null;
  hasLongGap: boolean;
}

export interface TransportAnalyticsResponse {
  activeTerm: ReturnType<typeof toAcademicTermDto> | null;
  term: ReturnType<typeof toAcademicTermDto> | null;
  filters: {
    mode: "WEEKLY" | "DATE";
    dayFilter: ScheduleDayOfWeek | "ALL";
    selectedDay: ScheduleDayOfWeek;
    date: string | null;
    building: string | null;
    bucketMode: "WAVE" | "EXACT_30M";
    waves: number[];
    busCapacities: number[];
  };
  availableBuildings: string[];
  summary: {
    totalActiveStudents: number;
    submittedCount: number;
    missingScheduleCount: number;
    compliancePercent: number;
    activeBusRidersCount: number;
    excludedApprovedLeaveCount: number;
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
  complianceDirectory: ComplianceDirectoryItemDto[];
}

export async function getTransportAnalytics(
  query: ParsedTransportAnalyticsQuery,
): Promise<TransportAnalyticsResponse> {
  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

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
      filters: {
        mode: query.mode,
        dayFilter: query.dayFilter,
        selectedDay: query.selectedDay,
        date: query.date,
        building: query.building,
        bucketMode: query.bucketMode,
        waves: query.waves,
        busCapacities: query.busCapacities,
      },
      availableBuildings: [],
      summary: {
        totalActiveStudents: 0,
        submittedCount: 0,
        missingScheduleCount: 0,
        compliancePercent: 0,
        activeBusRidersCount: 0,
        excludedApprovedLeaveCount: 0,
        selfTransportCount: 0,
        dayOffCount: 0,
        longGapRidersCount: 0,
        peakReturnWave: null,
      },
      weeklyMatrix: [],
      outboundBuckets: [],
      returnBuckets: [],
      excludedStudents: [],
      complianceDirectory: [],
    };
  }

  // Fetch active students + their schedule for targetTerm, and (when mode=DATE) overlapping APPROVED permissions
  const [students, approvedPermissions] = await Promise.all([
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
                dayOfWeek: true,
                startMinute: true,
                endMinute: true,
                campus: true,
                building: true,
                room: true,
              },
            },
          },
        },
      },
      orderBy: [{ user: { name: "asc" } }],
    }),
    query.mode === "DATE" && query.date
      ? (() => {
          // Permission.startDate / endDate are PostgreSQL DATE (@db.Date); anchor via Asia/Riyadh date range
          const riyadhRange = getRiyadhDateRange(query.date)!;
          return prisma.permission.findMany({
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
          });
        })()
      : Promise.resolve([]),
  ]);

  const permissionMap = new Map(approvedPermissions.map((p) => [p.studentId, p]));

  // Collect all distinct buildings across the term (case- and whitespace-deduplicated)
  const buildingMap = new Map<string, string>();
  let hasFridayEntries = false;
  let hasSaturdayEntries = false;

  for (const st of students) {
    const entries = st.schedules[0]?.entries ?? [];
    for (const entry of entries) {
      if (isOnlineScheduleEntry(entry)) continue;
      const cleaned = entry.building?.trim().replace(/\s+/g, " ");
      if (cleaned) {
        const key = normalizeBuildingKey(cleaned);
        if (!buildingMap.has(key)) buildingMap.set(key, cleaned);
      }
      if (entry.dayOfWeek === "FRIDAY") hasFridayEntries = true;
      if (entry.dayOfWeek === "SATURDAY") hasSaturdayEntries = true;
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

    // Group entries by day (applying optional building filter)
    const entriesByDay = new Map<
      ScheduleDayOfWeek,
      Array<{ startMinute: number; endMinute: number; building: string | null }>
    >();

    for (const e of allEntries) {
      // Online/Blackboard classes remain in the student's schedule & .ics, but require no bus seat
      if (isOnlineScheduleEntry(e)) continue;
      if (!matchesBuildingFilter(e.building, query.building)) continue;
      const list = entriesByDay.get(e.dayOfWeek) ?? [];
      list.push({ startMinute: e.startMinute, endMinute: e.endMinute, building: e.building });
      entriesByDay.set(e.dayOfWeek, list);
    }

    // Populate weekly matrix (always reflects schedule pattern across days)
    for (const day of matrixDays) {
      const dayEntries = entriesByDay.get(day);
      if (!dayEntries || dayEntries.length === 0) continue;
      const bucket = matrixByDay.get(day)!;

      if (sched && !sched.needsTransport) {
        bucket.selfTransportCount++;
        continue;
      }

      // In DATE mode, exclude approved-leave students only on the selected date's weekday
      if (query.mode === "DATE" && day === query.selectedDay && permissionMap.has(st.userId)) {
        continue;
      }

      const agg = aggregateStudentDayEntries(dayEntries);
      bucket.totalRiders++;
      if (agg.hasLongGap) bucket.longGapCount++;

      const outKey = resolveOutboundSlot(agg.earliestStartMinute, query.bucketMode).label;
      bucket.outboundCounts.set(outKey, (bucket.outboundCounts.get(outKey) ?? 0) + 1);

      const retBucket = resolveReturnBucket(agg.latestEndMinute, query.bucketMode, query.waves);
      bucket.returnWaveCounts.set(
        retBucket.key,
        (bucket.returnWaveCounts.get(retBucket.key) ?? 0) + 1,
      );
    }

    // Populate selectedDay detail & compliance directory
    const selectedEntries = entriesByDay.get(query.selectedDay) ?? [];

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
        returnWaveLabel: null,
        maxGapMinutes: 0,
        gapWindow: null,
        hasLongGap: false,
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
        returnWaveLabel: null,
        maxGapMinutes: 0,
        gapWindow: null,
        hasLongGap: false,
      });
      continue;
    }

    const agg = aggregateStudentDayEntries(selectedEntries);
    const retBucket = resolveReturnBucket(agg.latestEndMinute, query.bucketMode, query.waves);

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
      maxGapMinutes: agg.maxGapMinutes,
      gapWindow: agg.gapWindow,
      hasLongGap: agg.hasLongGap,
      returnWaveKey: retBucket.key,
      returnWaveLabel: retBucket.label,
      sessionCount: agg.sessionCount,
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
        returnWaveLabel: baseRef.returnWaveLabel,
        maxGapMinutes: baseRef.maxGapMinutes,
        gapWindow: baseRef.gapWindow,
        hasLongGap: baseRef.hasLongGap,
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
        returnWaveLabel: baseRef.returnWaveLabel,
        maxGapMinutes: baseRef.maxGapMinutes,
        gapWindow: baseRef.gapWindow,
        hasLongGap: baseRef.hasLongGap,
      });
      continue;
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
      returnWaveLabel: baseRef.returnWaveLabel,
      maxGapMinutes: baseRef.maxGapMinutes,
      gapWindow: baseRef.gapWindow,
      hasLongGap: baseRef.hasLongGap,
    });
  }

  // Build Outbound buckets from activeBusRiders
  const outboundMap = new Map<
    string,
    { key: string; minute: number; label: string; students: AnalyticsStudentRef[] }
  >();
  for (const rider of activeBusRiders) {
    const slot = resolveOutboundSlot(rider.earliestStartMinute, query.bucketMode);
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
      allocation: estimateBusAllocation(b.students.length, query.busCapacities),
      students: b.students,
    }));

  // Build Return buckets from activeBusRiders
  const returnMap = new Map<
    string,
    { key: string; minute: number | null; label: string; students: AnalyticsStudentRef[] }
  >();

  // Pre-seed configured waves in WAVE mode so empty waves still appear consistently
  if (query.bucketMode === "WAVE") {
    for (const w of query.waves) {
      const label = formatMinuteTo24h(w);
      returnMap.set(String(w), { key: String(w), minute: w, label, students: [] });
    }
  }

  for (const rider of activeBusRiders) {
    const bucket = resolveReturnBucket(rider.latestEndMinute, query.bucketMode, query.waves);
    const existing = returnMap.get(bucket.key);
    if (existing) existing.students.push(rider);
    else returnMap.set(bucket.key, { ...bucket, students: [rider] });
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
      allocation: estimateBusAllocation(b.students.length, query.busCapacities),
      students: b.students,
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
          ...query.waves.map((w) => ({
            key: String(w),
            label: formatMinuteTo24h(w),
            minute: w as number | null,
          })),
          ...(matrixDays.some((d) => (matrixByDay.get(d)?.returnWaveCounts.get(AFTER_LAST_WAVE_KEY) ?? 0) > 0)
            ? [
                {
                  key: AFTER_LAST_WAVE_KEY,
                  label: `>${formatMinuteTo24h(query.waves[query.waves.length - 1])}`,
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
        const alloc = estimateBusAllocation(riderCount, query.busCapacities);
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

  return {
    activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
    term: toAcademicTermDto(targetTerm),
    filters: {
      mode: query.mode,
      dayFilter: query.dayFilter,
      selectedDay: query.selectedDay,
      date: query.date,
      building: query.building,
      bucketMode: query.bucketMode,
      waves: query.waves,
      busCapacities: query.busCapacities,
    },
    availableBuildings,
    summary: {
      totalActiveStudents,
      submittedCount,
      missingScheduleCount,
      compliancePercent,
      activeBusRidersCount: activeBusRiders.length,
      excludedApprovedLeaveCount: excludedStudents.length,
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
    bucketMode: "WAVE",
    waves: [...DEFAULT_RETURN_WAVES],
    busCapacities: [...DEFAULT_BUS_CAPACITIES],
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
  };
}
