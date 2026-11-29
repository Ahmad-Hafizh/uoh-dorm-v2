import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireRole } from "@/lib/server/http";
import {
  formatIsoDateOnly,
  isPast24HoursSinceStart,
  parseIsoDateOnly,
  todayInRiyadhIso,
} from "@/lib/server/permissions";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const EXPIRING_WINDOW_DAYS = 60;

const riyadhDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Riyadh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toRiyadhIsoDate(date: Date): string {
  return riyadhDateFormatter.format(date);
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const utc = parseIsoDateOnly(isoDate)!;
  return formatIsoDateOnly(new Date(utc.getTime() + deltaDays * MS_PER_DAY));
}

function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/**
 * GET /api/dashboard/admin — Aggregated metrics, switchable daily activity chart,
 * student status breakdown, and unified action queues for ADMIN / STAFF.
 */
export const GET = handle(async (req: Request) => {
  await requireRole("ADMIN", "STAFF");

  const url = new URL(req.url);
  const rangeParam = url.searchParams.get("range");
  const range: "7d" | "30d" = rangeParam === "30d" ? "30d" : "7d";
  const bucketCount = 7;
  const daysPerBucket = range === "30d" ? 4 : 1; // 7d -> 7x1d (7 days), 30d -> 7x4d (28 days)
  const totalWindowDays = bucketCount * daysPerBucket;

  const todayIso = todayInRiyadhIso();
  const todayUtc = parseIsoDateOnly(todayIso)!;
  const expiringCutoffUtc = new Date(todayUtc.getTime() + EXPIRING_WINDOW_DAYS * MS_PER_DAY);

  const currentStartIso = addDaysIso(todayIso, -(totalWindowDays - 1));
  const prevStartIso = addDaysIso(currentStartIso, -totalWindowDays);
  const queryStartDate = new Date(`${prevStartIso}T00:00:00+03:00`);

  const [
    totalStudents,
    academicGroups,
    residenceGroups,
    complaintGroups,
    docGroups,
    permissionsPending,
    candidateOverstays,
    expiringResidencyDocs,
    nationalityGroups,
    recentPendingPermissions,
    pendingDocRequests,
    openComplaints,
    permTimestamps,
    docTimestamps,
    complaintTimestamps,
    formSubmissionTimestamps,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.student.groupBy({
      by: ["academicStatus"],
      _count: { _all: true },
    }),
    prisma.student.groupBy({
      by: ["residenceStatus"],
      _count: { _all: true },
    }),
    prisma.complaint.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.documentRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.permission.count({ where: { status: "PENDING" } }),
    prisma.permission.findMany({
      where: {
        status: { in: ["ACTIVE", "APPROVED"] },
        endDate: { lt: todayUtc },
      },
      orderBy: { endDate: "asc" },
      take: 50,
      include: {
        student: {
          select: {
            roomNumber: true,
            phone: true,
            nationality: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    prisma.studentDocument.findMany({
      where: {
        isCurrent: true,
        documentType: { code: "RESIDENCY" },
        expiresAt: { not: null, lte: expiringCutoffUtc },
      },
      orderBy: { expiresAt: "asc" },
      take: 50,
      include: {
        student: {
          select: {
            nationality: true,
            roomNumber: true,
            phone: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    prisma.student.groupBy({
      by: ["nationality"],
      _count: { _all: true },
    }),
    prisma.permission.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        student: {
          select: {
            roomNumber: true,
            phone: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    prisma.documentRequest.findMany({
      where: { status: { in: ["PENDING", "APPROVED", "IN_PROGRESS"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        documentType: {
          select: { code: true, nameEn: true, nameAr: true },
        },
        student: {
          select: {
            roomNumber: true,
            phone: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    prisma.complaint.findMany({
      where: { status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] } },
      orderBy: [{ createdAt: "desc" }],
      take: 20,
      include: {
        category: { select: { name: true } },
        student: {
          select: {
            roomNumber: true,
            phone: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    prisma.permission.findMany({
      where: { createdAt: { gte: queryStartDate } },
      select: { createdAt: true },
    }),
    prisma.documentRequest.findMany({
      where: { createdAt: { gte: queryStartDate } },
      select: { createdAt: true },
    }),
    prisma.complaint.findMany({
      where: { createdAt: { gte: queryStartDate } },
      select: { createdAt: true },
    }),
    prisma.formSubmission.findMany({
      where: { submittedAt: { gte: queryStartDate } },
      select: { submittedAt: true },
    }),
  ]);

  // Student breakdown
  const academicMap = new Map(academicGroups.map((g) => [g.academicStatus, g._count._all]));
  const residenceMap = new Map(residenceGroups.map((g) => [g.residenceStatus, g._count._all]));
  const student_stats = {
    total: totalStudents,
    active: academicMap.get("ACTIVE") ?? 0,
    on_leave: academicMap.get("ON_LEAVE") ?? 0,
    inside_sakan: residenceMap.get("INSIDE_SAKAN") ?? 0,
    outside_sakan: residenceMap.get("OUTSIDE_SAKAN") ?? 0,
  };

  // Complaints breakdown: PENDING | ASSIGNED + IN_PROGRESS | RESOLVED
  const complaintMap = new Map(complaintGroups.map((g) => [g.status, g._count._all]));
  const complaints = {
    pending: complaintMap.get("PENDING") ?? 0,
    in_progress: (complaintMap.get("ASSIGNED") ?? 0) + (complaintMap.get("IN_PROGRESS") ?? 0),
    resolved: complaintMap.get("RESOLVED") ?? 0,
  };

  // Document requests breakdown
  const docMap = new Map(docGroups.map((g) => [g.status, g._count._all]));
  const documents = {
    pending: docMap.get("PENDING") ?? 0,
    in_progress: (docMap.get("APPROVED") ?? 0) + (docMap.get("IN_PROGRESS") ?? 0),
    completed: docMap.get("COMPLETED") ?? 0,
  };

  // Build 7 activity buckets + previous-period comparison
  type CategoryKey = "permissions" | "documents" | "complaints" | "forms";
  const buckets = Array.from({ length: bucketCount }, (_, i) => {
    const startIso = addDaysIso(currentStartIso, i * daysPerBucket);
    const endIso = addDaysIso(startIso, daysPerBucket - 1);
    return {
      date: endIso,
      start_date: startIso,
      end_date: endIso,
      is_current: i === bucketCount - 1,
      permissions: 0,
      documents: 0,
      complaints: 0,
      forms: 0,
      total: 0,
    };
  });

  const totals = { all: 0, permissions: 0, documents: 0, complaints: 0, forms: 0 };
  const prevTotals = { all: 0, permissions: 0, documents: 0, complaints: 0, forms: 0 };
  const todayCounts = { all: 0, permissions: 0, documents: 0, complaints: 0, forms: 0 };

  const currentStartUtc = parseIsoDateOnly(currentStartIso)!;
  const prevStartUtc = parseIsoDateOnly(prevStartIso)!;

  const tally = (dates: Date[], key: CategoryKey) => {
    for (const dt of dates) {
      const iso = toRiyadhIsoDate(dt);
      const dayUtc = parseIsoDateOnly(iso);
      if (!dayUtc) continue;
      if (iso === todayIso) {
        todayCounts[key] += 1;
        todayCounts.all += 1;
      }
      if (dayUtc >= currentStartUtc && dayUtc <= todayUtc) {
        const diffDays = Math.round((dayUtc.getTime() - currentStartUtc.getTime()) / MS_PER_DAY);
        const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor(diffDays / daysPerBucket)));
        buckets[idx][key] += 1;
        buckets[idx].total += 1;
        totals[key] += 1;
        totals.all += 1;
      } else if (dayUtc >= prevStartUtc && dayUtc < currentStartUtc) {
        prevTotals[key] += 1;
        prevTotals.all += 1;
      }
    }
  };

  tally(permTimestamps.map((r) => r.createdAt), "permissions");
  tally(docTimestamps.map((r) => r.createdAt), "documents");
  tally(complaintTimestamps.map((r) => r.createdAt), "complaints");
  tally(formSubmissionTimestamps.map((r) => r.submittedAt), "forms");

  const activity_overview = {
    range,
    totals,
    prev_totals: prevTotals,
    delta_pct: {
      all: computeDeltaPct(totals.all, prevTotals.all),
      permissions: computeDeltaPct(totals.permissions, prevTotals.permissions),
      documents: computeDeltaPct(totals.documents, prevTotals.documents),
      complaints: computeDeltaPct(totals.complaints, prevTotals.complaints),
      forms: computeDeltaPct(totals.forms, prevTotals.forms),
    },
    today: todayCounts,
    buckets,
  };

  // Overstay permissions: ACTIVE past endDate, or APPROVED past endDate that auto-started (>24h past startDate)
  const overstay_permissions = candidateOverstays
    .filter((p) => p.status === "ACTIVE" || isPast24HoursSinceStart(p.startDate))
    .map((p) => {
      const endUtc = parseIsoDateOnly(formatIsoDateOnly(p.endDate))!;
      const daysOverdue = Math.max(1, Math.round((todayUtc.getTime() - endUtc.getTime()) / MS_PER_DAY));
      return {
        id: p.id,
        user_id: p.studentId,
        user_name: p.student.user.name,
        permission_type: p.permissionType,
        destination: p.destination || p.overnightAddress || "",
        start_date: formatIsoDateOnly(p.startDate),
        end_date: formatIsoDateOnly(p.endDate),
        days_overdue: daysOverdue,
        room_number: p.student.roomNumber,
        phone: p.student.phone,
        nationality: p.student.nationality,
      };
    });

  // Expiring Iqomah / Residency list (within 60 days or already expired)
  const iqomah_expiring = expiringResidencyDocs
    .filter((d) => d.expiresAt !== null)
    .map((d) => {
      const expIso = formatIsoDateOnly(d.expiresAt!);
      const expUtc = parseIsoDateOnly(expIso)!;
      const daysLeft = Math.round((expUtc.getTime() - todayUtc.getTime()) / MS_PER_DAY);
      return {
        id: d.studentId,
        full_name: d.student.user.name,
        nationality: d.student.nationality ?? "",
        room_number: d.student.roomNumber,
        phone: d.student.phone,
        iqomah_number: d.number ?? "",
        iqomah_expiry: expIso,
        days_left: daysLeft,
      };
    });

  // Nationalities distribution sorted by descending count
  const nationalities = nationalityGroups
    .filter((g) => g.nationality && g.nationality.trim().length > 0)
    .map((g) => ({
      nationality: g.nationality!.trim(),
      count: g._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  const recent_permissions_pending = recentPendingPermissions.map((p) => ({
    id: p.id,
    user_name: p.student.user.name,
    room_number: p.student.roomNumber,
    phone: p.student.phone,
    permission_type: p.permissionType,
    destination: p.destination || p.overnightAddress || "",
    start_date: formatIsoDateOnly(p.startDate),
    end_date: formatIsoDateOnly(p.endDate),
    created_at: p.createdAt.toISOString(),
  }));

  const pending_document_requests = pendingDocRequests.map((d) => ({
    id: d.id,
    user_name: d.student.user.name,
    room_number: d.student.roomNumber,
    phone: d.student.phone,
    document_code: d.documentType.code,
    document_name_en: d.documentType.nameEn,
    document_name_ar: d.documentType.nameAr,
    status: d.status,
    notes: d.notes ?? "",
    created_at: d.createdAt.toISOString(),
    updated_at: d.updatedAt.toISOString(),
  }));

  const open_complaints = openComplaints.map((c) => ({
    id: c.id,
    ticket_number: c.ticketNumber,
    title: c.title,
    category_name: c.category.name,
    status: c.status,
    priority: c.priority,
    user_name: c.student.user.name,
    room_number: c.student.roomNumber,
    phone: c.student.phone,
    created_at: c.createdAt.toISOString(),
    updated_at: c.updatedAt.toISOString(),
  }));

  return NextResponse.json(
    {
      total_students: totalStudents,
      student_stats,
      complaints,
      documents,
      permissions_pending: permissionsPending,
      activity_overview,
      overstay_permissions,
      iqomah_expiring,
      nationalities,
      recent_permissions_pending,
      pending_document_requests,
      open_complaints,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
