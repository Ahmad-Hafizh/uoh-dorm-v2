import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { buildMultiSheetExcelBuffer, type ExcelSheetSpec } from "@/lib/excel";
import {
  formatWavesCsv,
  parseTransportAnalyticsQuery,
} from "@/lib/schedule/analytics-validation";
import { getTransportAnalytics } from "@/lib/server/transport-analytics";
import type { ScheduleDayOfWeek } from "@/lib/schedule/time";

const DAY_NAMES: Record<ScheduleDayOfWeek, { en: string; ar: string }> = {
  SUNDAY: { en: "Sunday", ar: "الأحد" },
  MONDAY: { en: "Monday", ar: "الاثنين" },
  TUESDAY: { en: "Tuesday", ar: "الثلاثاء" },
  WEDNESDAY: { en: "Wednesday", ar: "الأربعاء" },
  THURSDAY: { en: "Thursday", ar: "الخميس" },
  FRIDAY: { en: "Friday", ar: "الجمعة" },
  SATURDAY: { en: "Saturday", ar: "السبت" },
};

function statusLabel(
  status: "OK" | "NEAR_FULL" | "OVER_CAPACITY",
  lang: "en" | "ar",
): string {
  if (lang === "ar") {
    if (status === "OVER_CAPACITY") return "تجاوز السعة";
    if (status === "NEAR_FULL") return "شبه ممتلئة";
    return "متاح";
  }
  if (status === "OVER_CAPACITY") return "Over Capacity";
  if (status === "NEAR_FULL") return "Near Full";
  return "OK";
}

function rosterStatusLabel(
  dayStatus: "BUS_RIDER" | "APPROVED_LEAVE" | "SELF_TRANSPORT" | "DAY_OFF" | "MISSING_SCHEDULE",
  lang: "en" | "ar",
): string {
  if (lang === "ar") {
    if (dayStatus === "BUS_RIDER") return "راكب حافلة";
    if (dayStatus === "APPROVED_LEAVE") return "إجازة معتمدة";
    if (dayStatus === "SELF_TRANSPORT") return "مواصلات خاصة";
    if (dayStatus === "DAY_OFF") return "بدون محاضرات";
    return "لم يُدخل الجدول";
  }
  if (dayStatus === "BUS_RIDER") return "Bus Rider";
  if (dayStatus === "APPROVED_LEAVE") return "Approved Leave";
  if (dayStatus === "SELF_TRANSPORT") return "Self Transport";
  if (dayStatus === "DAY_OFF") return "Day Off";
  return "Missing Schedule";
}

/**
 * GET /api/schedules/transport-analytics/export — Exports a 4-worksheet `.xlsx` report
 * (`Summary & Waves`, `Weekly Matrix`, `Student Roster`, `Missing Schedules`) using `lib/excel.ts`
 * (ADMIN & STAFF only).
 */
export const GET = handle(async (req: Request) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { searchParams } = new URL(req.url);
  const lang: "en" | "ar" = searchParams.get("lang")?.toLowerCase() === "ar" ? "ar" : "en";
  const isAr = lang === "ar";

  const query = parseTransportAnalyticsQuery(searchParams);
  const data = await getTransportAnalytics(query);

  const termLabel = data.term
    ? isAr
      ? `${data.term.nameAr} (${data.term.code})`
      : `${data.term.nameEn} (${data.term.code})`
    : isAr
      ? "لا يوجد فصل نشط"
      : "No Active Term";

  const modeAndDayLabel =
    data.filters.mode === "DATE" && data.filters.date
      ? isAr
        ? `تاريخ محدد · ${data.filters.date}`
        : `Specific Date · ${data.filters.date}`
      : isAr
        ? `أسبوعي · ${DAY_NAMES[data.filters.selectedDay].ar}`
        : `Weekly · ${DAY_NAMES[data.filters.selectedDay].en}`;

  const selectedZone = data.filters.zoneId
    ? data.availableZones.find((z) => z.id === data.filters.zoneId) ?? null
    : null;
  const zoneFilterLabel = selectedZone
    ? isAr
      ? selectedZone.nameAr
      : selectedZone.nameEn
    : isAr
      ? "جميع المناطق"
      : "All Zones";

  // Worksheet 1: Summary & Waves
  const summaryRows: Record<string, unknown>[] = [
    {
      section: isAr ? "معلومات التقرير" : "Report Metadata",
      slot: isAr ? "الفصل الدراسي" : "Academic Term",
      riders: termLabel,
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    {
      section: isAr ? "معلومات التقرير" : "Report Metadata",
      slot: isAr ? "الوضع / اليوم / التاريخ" : "Mode / Day / Date",
      riders: modeAndDayLabel,
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    {
      section: isAr ? "معلومات التقرير" : "Report Metadata",
      slot: isAr ? "المبنى / المنطقة" : "Building / Zone Filter",
      riders: `${data.filters.building ?? (isAr ? "جميع المباني" : "All Buildings")} · ${zoneFilterLabel}`,
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    {
      section: isAr ? "معلومات التقرير" : "Report Metadata",
      slot: isAr ? "سعة الحافلات / الموجات" : "Fleet Capacities / Waves",
      riders: `${data.filters.busCapacities.join(", ")} | ${formatWavesCsv(data.filters.waves)}`,
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    {
      section: isAr ? "معلومات التقرير" : "Report Metadata",
      slot: isAr ? "نسبة الالتزام بإدخال الجداول" : "Schedule Compliance",
      riders: `${data.summary.submittedCount} / ${data.summary.totalActiveStudents} (${data.summary.compliancePercent}%)`,
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    {
      section: isAr ? "معلومات التقرير" : "Report Metadata",
      slot: isAr ? "الطلاب في إجازة معتمدة" : "Excluded (Approved Leave)",
      riders: data.summary.excludedApprovedLeaveCount,
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    {
      section: isAr ? "معلومات التقرير" : "Report Metadata",
      slot: isAr ? "إمكانية الخروج المبكر (إجمالي)" : "Potential Early Release (Total)",
      riders: data.summary.totalPotentialEarlyReleaseCount,
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    ...(data.filters.mode === "DATE" && data.checkinsSummary.totalCount > 0
      ? [
          {
            section: isAr ? "معلومات التقرير" : "Report Metadata",
            slot: isAr ? "تأكيدات الطلاب (عدم الركوب / عودة مبكرة)" : "Student Check-ins (Not Riding / Early Return)",
            riders: data.checkinsSummary.totalCount,
            potentialEarly: "",
            longGap: "",
            buses: "",
            capacity: "",
            loadPct: "",
            status: isAr
              ? `${data.checkinsSummary.notRidingCount} عدم ركوب · ${data.checkinsSummary.earlyReturnCount} عودة مبكرة`
              : `${data.checkinsSummary.notRidingCount} Not Riding · ${data.checkinsSummary.earlyReturnCount} Early Return`,
          },
        ]
      : []),
    ...(data.filters.mode === "DATE" && data.activeCampusOverrides.length > 0
      ? data.activeCampusOverrides.map((ov) => ({
          section: isAr ? "معلومات التقرير" : "Report Metadata",
          slot: isAr ? "تعليق الدراسة / استثناء الحرم" : "Campus Day Override",
          riders: isAr
            ? `${ov.building ?? "جميع المباني"} — ${ov.titleAr}`
            : `${ov.building ?? "All Campus"} — ${ov.titleEn}`,
          potentialEarly: "",
          longGap: "",
          buses: "",
          capacity: "",
          loadPct: "",
          status:
            ov.type === "SUSPENDED"
              ? isAr
                ? "تعليق الدراسة"
                : "Suspended"
              : isAr
                ? "تحويل عن بعد"
                : "Online Only",
        }))
      : []),
    ...(data.filters.mode === "DATE" && data.classExceptionsSummary.totalCount > 0
      ? [
          {
            section: isAr ? "معلومات التقرير" : "Report Metadata",
            slot: isAr ? "استثناءات المحاضرات ليوم محدد" : "Single-Date Class Exceptions",
            riders: data.classExceptionsSummary.totalCount,
            potentialEarly: "",
            longGap: "",
            buses: "",
            capacity: "",
            loadPct: "",
            status: isAr
              ? `${data.classExceptionsSummary.cancelledCount} إلغاء · ${data.classExceptionsSummary.onlineCount} عن بعد`
              : `${data.classExceptionsSummary.cancelledCount} Cancelled · ${data.classExceptionsSummary.onlineCount} Online`,
          },
        ]
      : []),
    // Visual separator row between Report Metadata and operational wave rows
    {
      section: "",
      slot: "",
      riders: "",
      potentialEarly: "",
      longGap: "",
      buses: "",
      capacity: "",
      loadPct: "",
      status: "",
    },
    ...data.outboundBuckets.map((b) => ({
      section: isAr ? "الذهاب" : "Outbound",
      slot: b.label,
      riders: b.riderCount,
      potentialEarly: 0,
      longGap: b.longGapCount,
      buses: b.allocation.busesNeeded,
      capacity: b.allocation.allocatedCapacity,
      loadPct: b.allocation.loadPercent / 100,
      status: statusLabel(b.allocation.status, lang),
    })),
    ...data.returnBuckets.map((b) => ({
      section: isAr ? "موجة العودة" : "Return Wave",
      slot: b.label,
      riders: b.riderCount,
      potentialEarly: b.potentialEarlyReleaseCount,
      longGap: b.longGapCount,
      buses: b.allocation.busesNeeded,
      capacity: b.allocation.allocatedCapacity,
      loadPct: b.allocation.loadPercent / 100,
      status: statusLabel(b.allocation.status, lang),
    })),
  ];

  // Worksheet 2: Weekly Matrix
  const waveCols = data.weeklyMatrix[0]?.returnWaves ?? [];
  const weeklyRows: Record<string, unknown>[] = data.weeklyMatrix.map((row) => {
    const rec: Record<string, unknown> = {
      day: DAY_NAMES[row.dayOfWeek][lang],
      totalRiders: row.totalRiders,
      longGap: row.longGapCount,
      selfTransport: row.selfTransportCount,
    };
    for (const w of row.returnWaves) {
      rec[`wave_${w.key}`] = w.riderCount;
    }
    return rec;
  });

  // Worksheet 3: Student Roster (students with classes on selectedDay)
  const rosterRows: Record<string, unknown>[] = data.complianceDirectory
    .filter(
      (s) =>
        s.dayStatus === "BUS_RIDER" ||
        s.dayStatus === "APPROVED_LEAVE" ||
        s.dayStatus === "SELF_TRANSPORT",
    )
    .map((s) => ({
      universityId: s.universityId ?? "",
      name: isAr && s.arabicName ? s.arabicName : s.name,
      room: s.roomNumber ?? "",
      zone: isAr
        ? (s.lastZoneNameAr ?? s.firstZoneNameAr ?? "")
        : (s.lastZoneNameEn ?? s.firstZoneNameEn ?? ""),
      building: s.lastBuilding ?? s.firstBuilding ?? "",
      earliestStart: s.earliestStartTime ?? "",
      latestEnd: s.latestEndTime ?? "",
      returnWave: s.returnWaveLabel ?? "",
      longGap: s.hasLongGap ? `${s.maxGapMinutes}m (${s.gapWindow ?? ""})` : isAr ? "لا" : "No",
      status: rosterStatusLabel(s.dayStatus, lang),
    }));

  // Worksheet 4: Missing Schedules
  const missingRows: Record<string, unknown>[] = data.complianceDirectory
    .filter((s) => s.dayStatus === "MISSING_SCHEDULE")
    .map((s) => ({
      universityId: s.universityId ?? "",
      name: isAr && s.arabicName ? s.arabicName : s.name,
      room: s.roomNumber ?? "",
      program: isAr ? s.programAr ?? s.programEn ?? "" : s.programEn ?? s.programAr ?? "",
      phone: s.phone ?? "",
    }));

  const sheets: ExcelSheetSpec<Record<string, unknown>>[] = [
    {
      sheetName: isAr ? "الملخص والموجات" : "Summary & Waves",
      rtl: isAr,
      columns: [
        { header: isAr ? "القسم" : "Section", value: (r) => r.section, minWidth: 20 },
        { header: isAr ? "الفترة / البند" : "Slot / Metric", value: (r) => r.slot, minWidth: 26 },
        { header: isAr ? "عدد الركاب / القيمة" : "Riders / Value", value: (r) => r.riders, minWidth: 22, numFmt: "#,##0" },
        { header: isAr ? "خروج مبكر محتمل" : "Potential Early", value: (r) => r.potentialEarly, minWidth: 16, numFmt: "#,##0" },
        { header: isAr ? "فجوة طويلة" : "Long Gap", value: (r) => r.longGap, minWidth: 13, numFmt: "#,##0" },
        { header: isAr ? "عدد الحافلات" : "Est. Buses", value: (r) => r.buses, minWidth: 14, numFmt: "#,##0" },
        { header: isAr ? "السعة المخصصة" : "Capacity", value: (r) => r.capacity, minWidth: 14, numFmt: "#,##0" },
        { header: isAr ? "نسبة الامتلاء" : "Load %", value: (r) => r.loadPct, minWidth: 13, numFmt: "0%" },
        { header: isAr ? "الحالة" : "Status", value: (r) => r.status, minWidth: 16 },
      ],
      rows: summaryRows,
    },
    {
      sheetName: isAr ? "المصفوفة الأسبوعية" : "Weekly Matrix",
      rtl: isAr,
      columns: [
        { header: isAr ? "اليوم" : "Day", value: (r) => r.day, minWidth: 16 },
        ...waveCols.map((w) => ({
          header: w.label,
          value: (r: Record<string, unknown>) => r[`wave_${w.key}`] ?? 0,
          dir: "ltr" as const,
          minWidth: 12,
          numFmt: "#,##0",
        })),
        { header: isAr ? "إجمالي الركاب" : "Total Riders", value: (r) => r.totalRiders, minWidth: 15, numFmt: "#,##0" },
        { header: isAr ? "فجوة طويلة (≥3س)" : "Long Gap (>=3h)", value: (r) => r.longGap, minWidth: 18, numFmt: "#,##0" },
        { header: isAr ? "مواصلات خاصة" : "Self Transport", value: (r) => r.selfTransport, minWidth: 15, numFmt: "#,##0" },
      ],
      rows: weeklyRows,
    },
    {
      sheetName: isAr ? "قائمة الطلاب" : "Student Roster",
      rtl: isAr,
      columns: [
        { header: isAr ? "الرقم الجامعي" : "University ID", value: (r) => r.universityId, dir: "ltr", minWidth: 16 },
        { header: isAr ? "الاسم" : "Name", value: (r) => r.name, minWidth: 24 },
        { header: isAr ? "الغرفة" : "Room", value: (r) => r.room, dir: "ltr", minWidth: 12 },
        { header: isAr ? "المنطقة" : "Zone", value: (r) => r.zone, minWidth: 22 },
        { header: isAr ? "المبنى" : "Building", value: (r) => r.building, minWidth: 16 },
        { header: isAr ? "أول محاضرة" : "Earliest Start", value: (r) => r.earliestStart, dir: "ltr", minWidth: 14 },
        { header: isAr ? "آخر محاضرة" : "Latest End", value: (r) => r.latestEnd, dir: "ltr", minWidth: 14 },
        { header: isAr ? "موجة العودة" : "Return Wave", value: (r) => r.returnWave, dir: "ltr", minWidth: 14 },
        { header: isAr ? "فجوة طويلة" : "Long Gap", value: (r) => r.longGap, minWidth: 18 },
        { header: isAr ? "الحالة" : "Status", value: (r) => r.status, minWidth: 16 },
      ],
      rows: rosterRows,
    },
    {
      sheetName: isAr ? "بدون جدول" : "Missing Schedules",
      rtl: isAr,
      columns: [
        { header: isAr ? "الرقم الجامعي" : "University ID", value: (r) => r.universityId, dir: "ltr", minWidth: 16 },
        { header: isAr ? "الاسم" : "Name", value: (r) => r.name, minWidth: 24 },
        { header: isAr ? "الغرفة" : "Room", value: (r) => r.room, dir: "ltr", minWidth: 12 },
        { header: isAr ? "البرنامج" : "Program", value: (r) => r.program, minWidth: 22 },
        { header: isAr ? "الجوال" : "Phone", value: (r) => r.phone, dir: "ltr", minWidth: 16 },
      ],
      rows: missingRows,
    },
  ];

  const buffer = await buildMultiSheetExcelBuffer(sheets);
  const safeTerm = (data.term?.code ?? "term").replace(/[^A-Za-z0-9_-]+/g, "-");
  const safeDayOrDate = (
    data.filters.mode === "DATE" && data.filters.date ? data.filters.date : data.filters.selectedDay
  )
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-");

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="uoh-transport-${safeTerm}-${safeDayOrDate}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
});
