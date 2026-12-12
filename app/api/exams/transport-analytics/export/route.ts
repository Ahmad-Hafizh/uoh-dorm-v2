import { NextResponse } from "next/server";
import { badRequest, handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { buildMultiSheetExcelBuffer, type ExcelSheetSpec } from "@/lib/excel";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { getExamTransportAnalytics } from "@/lib/server/exams";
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

function statusLabel(status: "OK" | "NEAR_FULL" | "OVER_CAPACITY", lang: "en" | "ar"): string {
  if (lang === "ar") {
    if (status === "OVER_CAPACITY") return "تجاوز السعة";
    if (status === "NEAR_FULL") return "شبه ممتلئة";
    return "متاح";
  }
  if (status === "OVER_CAPACITY") return "Over Capacity";
  if (status === "NEAR_FULL") return "Near Full";
  return "OK";
}

/**
 * GET /api/exams/transport-analytics/export?termId=...&date=YYYY-MM-DD&zoneId=...&lang=en|ar —
 * Exports a 3-worksheet `.xlsx` Final Exam Bus Dispatch workbook (`Exam Overview`,
 * `Selected Date Dispatch`, `Exam Student Roster`) with native numbers and RTL support.
 * ADMIN & STAFF only.
 */
export const GET = handle(async (req: Request) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { searchParams } = new URL(req.url);

  const termId = searchParams.get("termId")?.trim() || null;
  const dateParam = searchParams.get("date")?.trim() || null;
  const zoneId = searchParams.get("zoneId")?.trim() || null;
  const lang: "en" | "ar" = searchParams.get("lang")?.toLowerCase() === "ar" ? "ar" : "en";
  const isAr = lang === "ar";

  if (dateParam && !getRiyadhDateRange(dateParam)) {
    throw badRequest("date must be a valid YYYY-MM-DD calendar date");
  }

  const data = await getExamTransportAnalytics({
    termId,
    date: dateParam,
    zoneId,
    lang,
  });

  // Worksheet 1: Exam Overview (all exam dates x 4 slots + 2-exam stay)
  const overviewRows: Record<string, unknown>[] = data.examDatesOverview.map((d) => {
    // Session 1 return (11:00) = S1 riders minus students staying between sessions
    // Session 2 outbound (11:40) = S2-only riders (session2Count)
    // Session 2 return (15:00) = S2-only riders + students staying between sessions
    const out0800 = d.session1Count;
    const ret1100 = Math.max(0, d.session1Count - d.twoExamsStayCount);
    const out1140 = d.session2Count;
    const ret1500 = d.session2Count + d.twoExamsStayCount;
    return {
      date: d.date,
      day: DAY_NAMES[d.dayOfWeek][lang],
      totalExams: d.totalExamsCount,
      inPersonRiders: d.inPersonRidersCount,
      out0800,
      ret1100,
      out1140,
      ret1500,
      twoExamsStay: d.twoExamsStayCount,
      onlineOnly: d.onlineOnlyCount,
    };
  });

  // Worksheet 2: Selected Date Dispatch (per slot & zone, assigned buses, capacity, load %)
  const dispatchRows: Record<string, unknown>[] = [];
  const allBuckets = [...data.outboundBuckets, ...data.returnBuckets];
  for (const bucket of allBuckets) {
    const dirLabel =
      bucket.direction === "OUTBOUND"
        ? isAr
          ? `ذهاب · الفترة ${bucket.session}`
          : `Outbound · Session ${bucket.session}`
        : isAr
          ? `عودة · الفترة ${bucket.session}`
          : `Return · Session ${bucket.session}`;

    const assignedNames = bucket.assignedBuses
      .map((b) => {
        const z = b.zoneId
          ? isAr
            ? b.zoneNameAr || b.zoneNameEn
            : b.zoneNameEn || b.zoneNameAr
          : isAr
            ? "جميع المناطق"
            : "All Zones";
        return `${b.busName} (${b.capacity}) · ${z}`;
      })
      .join(" | ");

    const assignedCap = bucket.assignedBuses.reduce((s, b) => s + b.capacity, 0);
    const effectiveCap = assignedCap > 0 ? assignedCap : bucket.allocation.allocatedCapacity;
    const loadPct = effectiveCap > 0 ? bucket.riderCount / effectiveCap : 0;

    if (bucket.zoneBreakdown.length === 0) {
      dispatchRows.push({
        direction: dirLabel,
        slotTime: bucket.label,
        zone: isAr ? "جميع المناطق" : "All Zones",
        riders: bucket.riderCount,
        assignedBuses: assignedNames || (isAr ? "لا توجد حافلة مخصصة" : "None assigned"),
        capacity: effectiveCap,
        loadPct,
        status: statusLabel(bucket.allocation.status, lang),
      });
    } else {
      for (const zb of bucket.zoneBreakdown) {
        const zoneAssigned = bucket.assignedBuses.filter(
          (b) => b.zoneId === zb.zoneId || b.zoneId === null,
        );
        const zoneBusNames = zoneAssigned
          .map((b) => `${b.busName} (${b.capacity})`)
          .join(" | ");
        const zoneCap = zoneAssigned.reduce((s, b) => s + b.capacity, 0);
        const zoneLoad = zoneCap > 0 ? zb.riderCount / zoneCap : loadPct;

        dispatchRows.push({
          direction: dirLabel,
          slotTime: bucket.label,
          zone: isAr ? zb.nameAr : zb.nameEn,
          riders: zb.riderCount,
          assignedBuses: zoneBusNames || assignedNames || (isAr ? "غير مخصص" : "Unassigned"),
          capacity: zoneCap > 0 ? zoneCap : effectiveCap,
          loadPct: zoneLoad,
          status: statusLabel(bucket.allocation.status, lang),
        });
      }
    }
  }

  // Worksheet 3: Exam Student Roster (riders + online-only + excluded/opted-out on selectedDate)
  const rosterRows: Record<string, unknown>[] = [
    ...data.riders.map((r) => ({
      universityId: r.universityId ?? "",
      name: isAr && r.arabicName ? r.arabicName : r.name,
      room: r.roomNumber ?? "",
      courses: r.courseLabels.join(" · "),
      sessions: r.sessions.map((s) => (isAr ? `الفترة ${s}` : `S${s}`)).join(" + "),
      examRoom: r.rooms.join(" | "),
      zone: isAr ? (r.zoneNameAr ?? "") : (r.zoneNameEn ?? ""),
      busTimes: `${r.outboundTime ?? "—"} → ${r.returnTime ?? "—"}`,
      status: r.stayingBetweenSessions
        ? isAr
          ? "اختباران (يبقى في الجامعة)"
          : "2 Exams (Stays on Campus)"
        : r.checkinStatus === "EARLY_RETURN"
          ? isAr
            ? "عودة مبكرة"
            : "Early Return"
          : isAr
            ? "راكب حافلة"
            : "Bus Rider",
    })),
    ...data.onlineOnlyStudents.map((r) => ({
      universityId: r.universityId ?? "",
      name: isAr && r.arabicName ? r.arabicName : r.name,
      room: r.roomNumber ?? "",
      courses: r.courseLabels.join(" · "),
      sessions: r.sessions.map((s) => (isAr ? `الفترة ${s}` : `S${s}`)).join(" + "),
      examRoom: isAr ? "عن بُعد" : "Online",
      zone: "",
      busTimes: "—",
      status: isAr ? "اختبار عن بُعد فقط" : "Online Only",
    })),
    ...data.optedOutCheckins.map((r) => ({
      universityId: r.universityId ?? "",
      name: isAr && r.arabicName ? r.arabicName : r.name,
      room: r.roomNumber ?? "",
      courses: r.courseLabels.join(" · "),
      sessions: r.sessions.map((s) => (isAr ? `الفترة ${s}` : `S${s}`)).join(" + "),
      examRoom: r.rooms.join(" | "),
      zone: isAr ? (r.zoneNameAr ?? "") : (r.zoneNameEn ?? ""),
      busTimes: "—",
      status: isAr ? "لن يركب الحافلة (بلاغ)" : "Not Riding (Check-in)",
    })),
    ...data.excludedPermissions.map((r) => ({
      universityId: r.universityId ?? "",
      name: isAr && r.arabicName ? r.arabicName : r.name,
      room: r.roomNumber ?? "",
      courses: r.courseLabels.join(" · "),
      sessions: r.sessions.map((s) => (isAr ? `الفترة ${s}` : `S${s}`)).join(" + "),
      examRoom: r.rooms.join(" | "),
      zone: isAr ? (r.zoneNameAr ?? "") : (r.zoneNameEn ?? ""),
      busTimes: "—",
      status: isAr ? "إجازة معتمدة" : "Approved Leave",
    })),
  ];

  const sheets: ExcelSheetSpec<Record<string, unknown>>[] = [
    {
      sheetName: isAr ? "ملخص الاختبارات" : "Exam Overview",
      rtl: isAr,
      columns: [
        { header: isAr ? "التاريخ" : "Date", value: (r) => r.date, dir: "ltr", minWidth: 14 },
        { header: isAr ? "اليوم" : "Day", value: (r) => r.day, minWidth: 14 },
        { header: isAr ? "إجمالي الاختبارات" : "Total Exams", value: (r) => r.totalExams, minWidth: 15, numFmt: "#,##0" },
        { header: isAr ? "ركاب الحافلات" : "In-Person Riders", value: (r) => r.inPersonRiders, minWidth: 16, numFmt: "#,##0" },
        { header: isAr ? "ذهاب 08:00" : "Outbound 08:00", value: (r) => r.out0800, minWidth: 14, numFmt: "#,##0" },
        { header: isAr ? "عودة 11:00" : "Return 11:00", value: (r) => r.ret1100, minWidth: 14, numFmt: "#,##0" },
        { header: isAr ? "ذهاب 11:40" : "Outbound 11:40", value: (r) => r.out1140, minWidth: 14, numFmt: "#,##0" },
        { header: isAr ? "عودة 15:00" : "Return 15:00", value: (r) => r.ret1500, minWidth: 14, numFmt: "#,##0" },
        { header: isAr ? "اختباران (بقاء)" : "2 Exams (Stay)", value: (r) => r.twoExamsStay, minWidth: 15, numFmt: "#,##0" },
        { header: isAr ? "عن بُعد فقط" : "Online Only", value: (r) => r.onlineOnly, minWidth: 14, numFmt: "#,##0" },
      ],
      rows: overviewRows,
    },
    {
      sheetName: isAr ? "توزيع حافلات اليوم" : "Selected Date Dispatch",
      rtl: isAr,
      columns: [
        { header: isAr ? "الاتجاه / الفترة" : "Direction / Session", value: (r) => r.direction, minWidth: 20 },
        { header: isAr ? "وقت الرحلة" : "Trip Time", value: (r) => r.slotTime, dir: "ltr", minWidth: 12 },
        { header: isAr ? "المنطقة" : "Zone", value: (r) => r.zone, minWidth: 24 },
        { header: isAr ? "عدد الركاب" : "Riders", value: (r) => r.riders, minWidth: 13, numFmt: "#,##0" },
        { header: isAr ? "الحافلات المخصصة" : "Assigned Buses", value: (r) => r.assignedBuses, minWidth: 28 },
        { header: isAr ? "السعة" : "Capacity", value: (r) => r.capacity, minWidth: 12, numFmt: "#,##0" },
        { header: isAr ? "نسبة الامتلاء" : "Load %", value: (r) => r.loadPct, minWidth: 13, numFmt: "0%" },
        { header: isAr ? "الحالة" : "Status", value: (r) => r.status, minWidth: 15 },
      ],
      rows: dispatchRows,
    },
    {
      sheetName: isAr ? "قائمة طلاب الاختبار" : "Exam Student Roster",
      rtl: isAr,
      columns: [
        { header: isAr ? "الرقم الجامعي" : "University ID", value: (r) => r.universityId, dir: "ltr", minWidth: 16 },
        { header: isAr ? "الاسم" : "Name", value: (r) => r.name, minWidth: 24 },
        { header: isAr ? "الغرفة" : "Room", value: (r) => r.room, dir: "ltr", minWidth: 12 },
        { header: isAr ? "المقررات" : "Courses", value: (r) => r.courses, minWidth: 26 },
        { header: isAr ? "الفترة" : "Session", value: (r) => r.sessions, minWidth: 14 },
        { header: isAr ? "القاعة / المبنى" : "Exam Venue", value: (r) => r.examRoom, minWidth: 22 },
        { header: isAr ? "المنطقة" : "Zone", value: (r) => r.zone, minWidth: 22 },
        { header: isAr ? "الحافلات" : "Bus Times", value: (r) => r.busTimes, dir: "ltr", minWidth: 16 },
        { header: isAr ? "الحالة" : "Status", value: (r) => r.status, minWidth: 22 },
      ],
      rows: rosterRows,
    },
  ];

  const buffer = await buildMultiSheetExcelBuffer(sheets);
  const safeTerm = (data.term?.code ?? "term").replace(/[^A-Za-z0-9_-]+/g, "-");
  const safeDate = (data.selectedDate ?? "all").replace(/[^0-9-]+/g, "");

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="uoh-exam-transport-${safeTerm}-${safeDate}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
});
