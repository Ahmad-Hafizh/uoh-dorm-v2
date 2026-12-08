import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireRole } from "@/lib/server/http";
import { toAnnouncementDto } from "@/lib/server/announcements";
import {
  formatIsoDateOnly,
  isPast24HoursSinceStart,
  parseIsoDateOnly,
  todayInRiyadhIso,
} from "@/lib/server/permissions";
import { formatMinuteTo24h, sortScheduleEntries } from "@/lib/schedule/time";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * GET /api/dashboard/student — Personal overview for the signed-in STUDENT:
 * profile summary, iqomah days left, open/total counts, active permissions,
 * recent announcements (with acknowledgement + form status), and document updates.
 */
export const GET = handle(async () => {
  const session = await requireRole("STUDENT");
  const userId = session.user.id;

  const now = new Date();
  const todayIso = todayInRiyadhIso();
  const todayUtc = parseIsoDateOnly(todayIso);

  const [
    userMeta,
    student,
    complaintsOpen,
    complaintsTotal,
    documentsOpen,
    documentsCompleted,
    documentsTotal,
    permissionsTotal,
    activePermissions,
    recentAnnouncements,
    recentDocRequests,
    openForms,
    activeTermWithSchedule,
    transportConfig,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { documentsLastReadAt: true },
    }),
    prisma.student.findUnique({
      where: { userId },
      include: {
        user: { select: { name: true } },
        program: { select: { nameEn: true } },
        documents: {
          where: {
            isCurrent: true,
            documentType: { code: { in: ["PASSPORT", "RESIDENCY"] } },
          },
          include: { documentType: { select: { code: true } } },
        },
      },
    }),
    prisma.complaint.count({
      where: {
        studentId: userId,
        status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] },
      },
    }),
    prisma.complaint.count({ where: { studentId: userId } }),
    prisma.documentRequest.count({
      where: {
        studentId: userId,
        status: { in: ["PENDING", "APPROVED", "IN_PROGRESS"] },
      },
    }),
    prisma.documentRequest.count({
      where: { studentId: userId, status: "COMPLETED" },
    }),
    prisma.documentRequest.count({ where: { studentId: userId } }),
    prisma.permission.count({ where: { studentId: userId } }),
    prisma.permission.findMany({
      where: {
        studentId: userId,
        status: { in: ["PENDING", "APPROVED", "ACTIVE"] },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.announcement.findMany({
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      take: 5,
      include: {
        author: { select: { name: true } },
        form: {
          select: {
            id: true,
            title: true,
            draft: true,
            opensAt: true,
            closesAt: true,
            fields: true,
          },
        },
        _count: { select: { acknowledgements: true } },
        acknowledgements: {
          where: { userId },
          select: { userId: true },
        },
        reads: {
          where: { userId },
          select: { userId: true },
        },
      },
    }),
    prisma.documentRequest.findMany({
      where: { studentId: userId },
      orderBy: { updatedAt: "desc" },
      take: 10,
      include: {
        documentType: { select: { code: true } },
      },
    }),
    prisma.form.findMany({
      where: {
        draft: false,
        AND: [
          { OR: [{ opensAt: null }, { opensAt: { lte: now } }] },
          { OR: [{ closesAt: null }, { closesAt: { gt: now } }] },
        ],
        submissions: { none: { studentId: userId } },
      },
      orderBy: [{ closesAt: "asc" }, { createdAt: "desc" }],
      take: 10,
      select: {
        id: true,
        title: true,
        description: true,
        closesAt: true,
        fields: true,
        useLocation: true,
        maxResponses: true,
        _count: { select: { submissions: true } },
      },
    }),
    prisma.academicTerm.findFirst({
      where: { isActive: true },
      include: {
        campusOverrides: todayUtc
          ? {
              where: { date: todayUtc },
              orderBy: [{ building: "asc" }, { createdAt: "asc" }],
            }
          : false,
        schedules: {
          where: { studentId: userId },
          include: {
            entries: {
              include: {
                exceptions: todayUtc
                  ? {
                      where: { date: todayUtc },
                      take: 1,
                    }
                  : false,
              },
            },
          },
          take: 1,
        },
      },
    }),
    prisma.transportConfig.findUnique({
      where: { id: "default" },
      select: { activeMode: true },
    }),
  ]);

  // Check which linked forms this student has already submitted
  const linkedFormIds = recentAnnouncements
    .map((a) => a.formId)
    .filter((fid): fid is string => Boolean(fid));
  const submittedFormIds = new Set(
    linkedFormIds.length > 0
      ? (
          await prisma.formSubmission.findMany({
            where: { studentId: userId, formId: { in: linkedFormIds } },
            select: { formId: true },
          })
        ).map((s) => s.formId)
      : [],
  );

  // Profile summary + Iqomah & Passport expiry calculations (null-safe)
  const studentDocs = student?.documents ?? [];
  const passportDoc = studentDocs.find((d) => d.documentType?.code === "PASSPORT") ?? null;
  const residencyDoc = studentDocs.find((d) => d.documentType?.code === "RESIDENCY") ?? null;

  let iqomahDaysLeft: number | null = null;
  let iqomahExpiryIso = "";
  if (residencyDoc?.expiresAt) {
    iqomahExpiryIso = formatIsoDateOnly(residencyDoc.expiresAt);
    const expUtc = parseIsoDateOnly(iqomahExpiryIso);
    if (expUtc && todayUtc) {
      iqomahDaysLeft = Math.round((expUtc.getTime() - todayUtc.getTime()) / MS_PER_DAY);
    }
  }

  let passportDaysLeft: number | null = null;
  let passportExpiryIso = "";
  if (passportDoc?.expiresAt) {
    passportExpiryIso = formatIsoDateOnly(passportDoc.expiresAt);
    const expUtc = parseIsoDateOnly(passportExpiryIso);
    if (expUtc && todayUtc) {
      passportDaysLeft = Math.round((expUtc.getTime() - todayUtc.getTime()) / MS_PER_DAY);
    }
  }

  const profile = student
    ? {
        full_name: student.user?.name ?? "",
        nationality: student.nationality ?? "",
        building:
          student.residenceStatus === "INSIDE_SAKAN"
            ? "Inside Sakan"
            : student.address || "Outside Sakan",
        room_number: student.roomNumber ?? "",
        program: student.program?.nameEn ?? "",
        academic_year: student.academicYear ?? "",
        passport_number: passportDoc?.number ?? "",
        passport_expiry: passportExpiryIso,
        iqomah_number: residencyDoc?.number ?? "",
        iqomah_expiry: iqomahExpiryIso,
        passport_file_id: passportDoc?.fileId ?? passportDoc?.fileUrl ?? null,
        iqomah_file_id: residencyDoc?.fileId ?? residencyDoc?.fileUrl ?? null,
      }
    : null;

  const active_permissions = activePermissions.map((p) => {
    const effectiveStatus =
      p.status === "APPROVED" && isPast24HoursSinceStart(p.startDate) ? "ACTIVE" : p.status;
    return {
      id: p.id,
      status: effectiveStatus,
      permission_type: p.permissionType,
      destination: p.destination || p.overnightAddress || "",
      start_date: formatIsoDateOnly(p.startDate),
      end_date: formatIsoDateOnly(p.endDate),
      admin_note: p.adminNote || null,
    };
  });

  const recent_announcements = recentAnnouncements.map((a) =>
    toAnnouncementDto(a, {
      hasAcknowledged: a.acknowledgements.length > 0,
      hasSeen: a.reads.length > 0,
      hasRespondedToForm: a.formId ? submittedFormIds.has(a.formId) : false,
    }),
  );

  const docsLastRead = userMeta?.documentsLastReadAt ?? null;
  const document_updates = recentDocRequests.map((r) => {
    const isProcessed =
      r.status === "APPROVED" ||
      r.status === "IN_PROGRESS" ||
      r.status === "COMPLETED" ||
      r.status === "REJECTED";
    const isUnread = isProcessed && (!docsLastRead || r.updatedAt > docsLastRead);
    return {
      id: r.id,
      request_type: r.documentType?.code ? r.documentType.code.toLowerCase() : "other",
      status: (r.status || "pending").toLowerCase(),
      admin_note: r.adminNote ?? null,
      result_file_id: r.resultFileId ?? null,
      dynamic_data: (r.dynamicData as Record<string, unknown> | null) ?? null,
      created_at: r.createdAt.toISOString(),
      updated_at: r.updatedAt.toISOString(),
      is_unread: isUnread,
    };
  });

  const pending_forms = openForms
    .filter((f) => f.maxResponses == null || (f._count?.submissions ?? 0) < f.maxResponses)
    .map((f) => ({
      id: f.id,
      title: f.title,
      description: f.description ?? "",
      closes_at: f.closesAt ? f.closesAt.toISOString() : null,
      question_count: Array.isArray(f.fields) ? f.fields.length : 0,
      use_location: Boolean(f.useLocation),
    }));

  const documents_unread_count = document_updates.filter((d) => d.is_unread).length;

  const activeSchedule = activeTermWithSchedule?.schedules[0] ?? null;
  const sortedScheduleEntries = sortScheduleEntries(activeSchedule?.entries ?? []);
  const todayOverrides = activeTermWithSchedule?.campusOverrides ?? [];
  const schedule_summary = activeTermWithSchedule
    ? {
        active_term: {
          id: activeTermWithSchedule.id,
          code: activeTermWithSchedule.code,
          name_en: activeTermWithSchedule.nameEn,
          name_ar: activeTermWithSchedule.nameAr,
          start_date: activeTermWithSchedule.startDate
            ? activeTermWithSchedule.startDate.toISOString()
            : null,
          end_date: activeTermWithSchedule.endDate
            ? activeTermWithSchedule.endDate.toISOString()
            : null,
        },
        has_schedule: sortedScheduleEntries.length > 0,
        needs_transport: activeSchedule?.needsTransport ?? true,
        today_campus_overrides: todayOverrides.map((ov) => ({
          id: ov.id,
          date: formatIsoDateOnly(ov.date),
          type: ov.type,
          building: ov.building,
          title_en: ov.titleEn,
          title_ar: ov.titleAr,
          notes: ov.notes,
        })),
        entries: sortedScheduleEntries.map((e) => {
          const todayEx = e.exceptions?.[0] ?? null;
          return {
            id: e.id,
            crn: e.crn,
            courseCode: e.courseCode,
            section: e.section,
            courseName: e.courseName,
            sessionType: e.sessionType,
            dayOfWeek: e.dayOfWeek,
            startMinute: e.startMinute,
            endMinute: e.endMinute,
            startTime: formatMinuteTo24h(e.startMinute),
            endTime: formatMinuteTo24h(e.endMinute),
            campus: e.campus,
            building: e.building,
            room: e.room,
            isOnline: e.isOnline,
            instructor: e.instructor,
            todayException: todayEx
              ? {
                  id: todayEx.id,
                  date: formatIsoDateOnly(todayEx.date),
                  type: todayEx.type,
                  reason: todayEx.reason,
                }
              : null,
          };
        }),
      }
    : null;

  return NextResponse.json(
    {
      profile,
      iqomah_days_left: iqomahDaysLeft,
      passport_days_left: passportDaysLeft,
      complaints_open: complaintsOpen,
      complaints_total: complaintsTotal,
      documents_open: documentsOpen,
      documents_completed: documentsCompleted,
      documents_total: documentsTotal,
      permissions_total: permissionsTotal,
      active_permissions,
      recent_announcements,
      document_updates,
      documents_unread_count,
      pending_forms,
      schedule_summary,
      transport_mode: transportConfig?.activeMode ?? "REGULAR",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
