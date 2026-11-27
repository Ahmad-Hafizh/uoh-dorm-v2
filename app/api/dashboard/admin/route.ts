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

/**
 * GET /api/dashboard/admin — Aggregated metrics, charts, overstay alerts,
 * expiring residency documents, and recent pending permissions for ADMIN / STAFF.
 */
export const GET = handle(async () => {
  await requireRole("ADMIN", "STAFF");

  const todayIso = todayInRiyadhIso();
  const todayUtc = parseIsoDateOnly(todayIso)!;
  const expiringCutoffUtc = new Date(todayUtc.getTime() + EXPIRING_WINDOW_DAYS * MS_PER_DAY);

  const [
    totalStudents,
    complaintGroups,
    docGroups,
    permissionsPending,
    candidateOverstays,
    expiringResidencyDocs,
    nationalityGroups,
    recentPendingPermissions,
  ] = await Promise.all([
    prisma.student.count(),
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
      take: 10,
      include: {
        student: { select: { user: { select: { name: true } } } },
      },
    }),
  ]);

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
    completed: docMap.get("COMPLETED") ?? 0,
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
    permission_type: p.permissionType,
    destination: p.destination || p.overnightAddress || "",
    start_date: formatIsoDateOnly(p.startDate),
    created_at: p.createdAt.toISOString(),
  }));

  return NextResponse.json(
    {
      total_students: totalStudents,
      complaints,
      documents,
      permissions_pending: permissionsPending,
      overstay_permissions,
      iqomah_expiring,
      nationalities,
      recent_permissions_pending,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
