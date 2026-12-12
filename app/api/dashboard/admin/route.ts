import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle } from "@/lib/server/http";
import { hasAnyScope, hasScope } from "@/lib/rbac-shared";
import { requireStaffDeskAccess } from "@/lib/server/rbac";
import {
  formatIsoDateOnly,
  isPast24HoursSinceStart,
  parseIsoDateOnly,
  todayInRiyadhIso,
} from "@/lib/server/permissions";
import { getAdminScheduleDashboardSummary } from "@/lib/server/transport-analytics";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const EXPIRING_WINDOW_DAYS = 60;

const riyadhDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Riyadh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const riyadhHourFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Riyadh",
  hour: "2-digit",
  hour12: false,
});

function toRiyadhIsoDate(date: Date): string {
  return riyadhDateFormatter.format(date);
}

function toRiyadhHour(date: Date): number {
  const h = Number(riyadhHourFormatter.format(date));
  return Number.isNaN(h) ? 0 : h % 24;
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
 * GET /api/dashboard/admin — Scope-aware aggregated metrics, switchable daily activity chart,
 * student status breakdown, and unified action queues for ADMIN / STAFF / Hybrid Student Desk.
 * Queries and returns ONLY modules covered by `session.user.staffScopes`.
 */
export const GET = handle(async (req: Request) => {
  const session = await requireStaffDeskAccess();

  const canStudents = hasScope(session.user, "students:read_basic");
  const canIqomah = hasScope(session.user, "students:read_sensitive");
  const canComplaints = hasAnyScope(session.user, ["complaints:read", "complaints:manage"]);
  const canDocuments = hasAnyScope(session.user, [
    "documents:read",
    "documents:process",
    "documents:export",
  ]);
  const canPermissions = hasAnyScope(session.user, ["permissions:read", "permissions:approve"]);
  const canTransport = hasAnyScope(session.user, ["transport:read", "transport:manage"]);
  const canForms = hasAnyScope(session.user, ["forms:read", "forms:manage"]);

  const allowed_modules: string[] = [];
  if (canStudents) allowed_modules.push("students");
  if (canIqomah) allowed_modules.push("iqomah");
  if (canComplaints) allowed_modules.push("complaints");
  if (canDocuments) allowed_modules.push("documents");
  if (canPermissions) allowed_modules.push("permissions");
  if (canTransport) allowed_modules.push("transport");
  if (canForms) allowed_modules.push("forms");

  const url = new URL(req.url);
  const rangeParam = url.searchParams.get("range");
  const range: "1d" | "7d" | "30d" | "1y" =
    rangeParam === "1d" || rangeParam === "30d" || rangeParam === "1y" ? rangeParam : "7d";

  const todayIso = todayInRiyadhIso();
  const todayUtc = parseIsoDateOnly(todayIso)!;
  const expiringCutoffUtc = new Date(todayUtc.getTime() + EXPIRING_WINDOW_DAYS * MS_PER_DAY);

  const [todayYear, todayMonth] = todayIso.split("-").map(Number);
  const currentHourSlot = Math.floor(toRiyadhHour(new Date()) / 3);
  let bucketCount: number;
  let currentStartIso: string;
  let currentEndIso: string;
  let prevStartIso: string;

  if (range === "1d") {
    bucketCount = 8; // 8 x 3-hour slots covering today (00:00..23:59 Riyadh)
    currentStartIso = todayIso;
    currentEndIso = todayIso;
    prevStartIso = addDaysIso(todayIso, -1);
  } else if (range === "30d") {
    // One daily bar for every calendar day of the current month (28–31 days)
    bucketCount = new Date(Date.UTC(todayYear, todayMonth, 0)).getUTCDate();
    const mm = String(todayMonth).padStart(2, "0");
    currentStartIso = `${todayYear}-${mm}-01`;
    currentEndIso = `${todayYear}-${mm}-${String(bucketCount).padStart(2, "0")}`;
    const prevMonthYear = todayMonth === 1 ? todayYear - 1 : todayYear;
    const prevMonthNum = todayMonth === 1 ? 12 : todayMonth - 1;
    prevStartIso = `${prevMonthYear}-${String(prevMonthNum).padStart(2, "0")}-01`;
  } else if (range === "1y") {
    bucketCount = 12; // 12 calendar months of the current year (Jan..Dec)
    currentStartIso = `${todayYear}-01-01`;
    currentEndIso = `${todayYear}-12-31`;
    prevStartIso = `${todayYear - 1}-01-01`;
  } else {
    bucketCount = 7;
    currentStartIso = addDaysIso(todayIso, -6);
    currentEndIso = todayIso;
    prevStartIso = addDaysIso(currentStartIso, -7);
  }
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
    recentPendingPermissions,
    pendingDocRequests,
    openComplaints,
    permTimestamps,
    docTimestamps,
    complaintTimestamps,
    formSubmissionTimestamps,
    scheduleSummary,
  ] = await Promise.all([
    canStudents ? prisma.student.count() : Promise.resolve(null),
    canStudents
      ? prisma.student.groupBy({
          by: ["academicStatus"],
          _count: { _all: true },
        })
      : Promise.resolve([]),
    canStudents
      ? prisma.student.groupBy({
          by: ["residenceStatus"],
          _count: { _all: true },
        })
      : Promise.resolve([]),
    canComplaints
      ? prisma.complaint.groupBy({
          by: ["status"],
          _count: { _all: true },
        })
      : Promise.resolve([]),
    canDocuments
      ? prisma.documentRequest.groupBy({
          by: ["status"],
          _count: { _all: true },
        })
      : Promise.resolve([]),
    canPermissions ? prisma.permission.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
    canPermissions
      ? prisma.permission.findMany({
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
        })
      : Promise.resolve([]),
    canIqomah
      ? prisma.studentDocument.findMany({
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
        })
      : Promise.resolve([]),
    canPermissions
      ? prisma.permission.findMany({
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
        })
      : Promise.resolve([]),
    canDocuments
      ? prisma.documentRequest.findMany({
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
        })
      : Promise.resolve([]),
    canComplaints
      ? prisma.complaint.findMany({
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
        })
      : Promise.resolve([]),
    canPermissions
      ? prisma.permission.findMany({
          where: { createdAt: { gte: queryStartDate } },
          select: { createdAt: true, status: true },
        })
      : Promise.resolve([]),
    canDocuments
      ? prisma.documentRequest.findMany({
          where: { createdAt: { gte: queryStartDate } },
          select: { createdAt: true, status: true },
        })
      : Promise.resolve([]),
    canComplaints
      ? prisma.complaint.findMany({
          where: { createdAt: { gte: queryStartDate } },
          select: { createdAt: true, status: true },
        })
      : Promise.resolve([]),
    canForms
      ? prisma.formSubmission.findMany({
          where: { submittedAt: { gte: queryStartDate } },
          select: { submittedAt: true },
        })
      : Promise.resolve([]),
    canTransport ? getAdminScheduleDashboardSummary() : Promise.resolve(null),
  ]);

  // Student breakdown
  const academicMap = new Map(academicGroups.map((g) => [g.academicStatus, g._count._all]));
  const residenceMap = new Map(residenceGroups.map((g) => [g.residenceStatus, g._count._all]));
  const student_stats = canStudents
    ? {
        total: totalStudents ?? 0,
        active: academicMap.get("ACTIVE") ?? 0,
        on_leave: academicMap.get("ON_LEAVE") ?? 0,
        inside_sakan: residenceMap.get("INSIDE_SAKAN") ?? 0,
        outside_sakan: residenceMap.get("OUTSIDE_SAKAN") ?? 0,
      }
    : null;

  // Complaints breakdown: PENDING | ASSIGNED + IN_PROGRESS | RESOLVED
  const complaintMap = new Map(complaintGroups.map((g) => [g.status, g._count._all]));
  const complaints = canComplaints
    ? {
        pending: complaintMap.get("PENDING") ?? 0,
        in_progress: (complaintMap.get("ASSIGNED") ?? 0) + (complaintMap.get("IN_PROGRESS") ?? 0),
        resolved: complaintMap.get("RESOLVED") ?? 0,
      }
    : null;

  // Document requests breakdown
  const docMap = new Map(docGroups.map((g) => [g.status, g._count._all]));
  const documents = canDocuments
    ? {
        pending: docMap.get("PENDING") ?? 0,
        in_progress: (docMap.get("APPROVED") ?? 0) + (docMap.get("IN_PROGRESS") ?? 0),
        resolved: docMap.get("COMPLETED") ?? 0,
        completed: docMap.get("COMPLETED") ?? 0,
      }
    : null;

  // Build activity buckets: 1d (8x3h), 7d (7 days), 30d (28-31 days of month), 1y (12 months)
  type CategoryKey = "permissions" | "documents" | "complaints" | "forms";
  const HOUR_LABELS = ["00:00", "03:00", "06:00", "09:00", "12:00", "15:00", "18:00", "21:00"];
  const buckets = Array.from({ length: bucketCount }, (_, i) => {
    if (range === "1d") {
      return {
        date: `${todayIso}T${String(i * 3).padStart(2, "0")}:00`,
        start_date: todayIso,
        end_date: todayIso,
        label: HOUR_LABELS[i],
        is_current: i === currentHourSlot,
        permissions: 0,
        documents: 0,
        complaints: 0,
        forms: 0,
        total: 0,
      };
    }
    if (range === "1y") {
      const m = i + 1;
      const mm = String(m).padStart(2, "0");
      const lastDay = new Date(Date.UTC(todayYear, m, 0)).getUTCDate();
      return {
        date: `${todayYear}-${mm}-01`,
        start_date: `${todayYear}-${mm}-01`,
        end_date: `${todayYear}-${mm}-${String(lastDay).padStart(2, "0")}`,
        is_current: m === todayMonth,
        permissions: 0,
        documents: 0,
        complaints: 0,
        forms: 0,
        total: 0,
      };
    }
    const dayIso = addDaysIso(currentStartIso, i);
    return {
      date: dayIso,
      start_date: dayIso,
      end_date: dayIso,
      is_current: dayIso === todayIso,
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
  const currentEndUtc = parseIsoDateOnly(currentEndIso)!;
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
      if (dayUtc >= currentStartUtc && dayUtc <= currentEndUtc) {
        let idx = -1;
        if (range === "1d") {
          idx = Math.floor(toRiyadhHour(dt) / 3);
        } else if (range === "1y") {
          idx = Number(iso.slice(5, 7)) - 1;
        } else {
          idx = Math.round((dayUtc.getTime() - currentStartUtc.getTime()) / MS_PER_DAY);
        }
        if (idx >= 0 && idx < bucketCount) {
          buckets[idx][key] += 1;
          buckets[idx].total += 1;
          totals[key] += 1;
          totals.all += 1;
        }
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

  // Task progress within the active range across Permissions, Document Requests, and Complaints
  const isInCurrentWindow = (dt: Date) => {
    const dayUtc = parseIsoDateOnly(toRiyadhIsoDate(dt));
    return dayUtc !== null && dayUtc >= currentStartUtc && dayUtc <= currentEndUtc;
  };
  let taskSolved = 0;
  let taskInProgress = 0;
  let taskPending = 0;
  for (const r of permTimestamps) {
    if (!isInCurrentWindow(r.createdAt)) continue;
    if (r.status === "APPROVED" || r.status === "COMPLETED") taskSolved += 1;
    else if (r.status === "ACTIVE") taskInProgress += 1;
    else if (r.status === "PENDING") taskPending += 1;
  }
  for (const r of docTimestamps) {
    if (!isInCurrentWindow(r.createdAt)) continue;
    if (r.status === "COMPLETED") taskSolved += 1;
    else if (r.status === "APPROVED" || r.status === "IN_PROGRESS") taskInProgress += 1;
    else if (r.status === "PENDING") taskPending += 1;
  }
  for (const r of complaintTimestamps) {
    if (!isInCurrentWindow(r.createdAt)) continue;
    if (r.status === "RESOLVED") taskSolved += 1;
    else if (r.status === "ASSIGNED" || r.status === "IN_PROGRESS") taskInProgress += 1;
    else if (r.status === "PENDING") taskPending += 1;
  }
  const taskTotal = taskSolved + taskInProgress + taskPending;
  const task_progress = {
    solved: taskSolved,
    in_progress: taskInProgress,
    pending: taskPending,
    total: taskTotal,
    solved_pct: taskTotal > 0 ? Math.round((taskSolved / taskTotal) * 100) : 0,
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

  const recent_permissions_pending = recentPendingPermissions.map((p) => ({
    id: p.id,
    user_id: p.studentId,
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
    user_id: d.studentId,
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
    user_id: c.studentId,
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
      allowed_modules,
      total_students: totalStudents,
      student_stats,
      complaints,
      documents,
      permissions_pending: canPermissions ? permissionsPending : null,
      activity_overview,
      task_progress,
      overstay_permissions: canPermissions ? overstay_permissions : [],
      iqomah_expiring: canIqomah ? iqomah_expiring : [],
      recent_permissions_pending: canPermissions ? recent_permissions_pending : [],
      pending_document_requests: canDocuments ? pending_document_requests : [],
      open_complaints: canComplaints ? open_complaints : [],
      schedule_summary: scheduleSummary,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
