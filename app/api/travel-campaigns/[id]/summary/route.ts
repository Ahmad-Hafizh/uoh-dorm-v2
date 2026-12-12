import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forbidden, handle, notFound, requireSession } from "@/lib/server/http";
import { canManageTravelCampaigns } from "@/lib/server/documents-rbac";
import { ACTIVE_STUDENT_WHERE } from "../../_lib";

type Ctx = { params: Promise<{ id: string }> };

type CensusStatus = "TRAVELING" | "NOT_TRAVELING" | "NO_RESPONSE";

const CENSUS_STATUS_LABELS: Record<CensusStatus, { en: string; ar: string }> = {
  TRAVELING: { en: "Traveling", ar: "مسافر" },
  NOT_TRAVELING: { en: "Not Traveling (Staying in Dorm)", ar: "غير مسافر (باقٍ في السكن)" },
  NO_RESPONSE: { en: "No Response", ar: "لم يرد" },
};

const RESIDENCE_LABELS: Record<string, { en: string; ar: string }> = {
  INSIDE_SAKAN: { en: "Inside Dorm", ar: "داخل السكن" },
  OUTSIDE_SAKAN: { en: "Outside Dorm", ar: "خارج السكن" },
};

const REQUEST_STATUS_LABELS: Record<string, { en: string; ar: string }> = {
  PENDING: { en: "Pending", ar: "قيد الانتظار" },
  APPROVED: { en: "Approved", ar: "تمت الموافقة" },
  IN_PROGRESS: { en: "In Progress", ar: "قيد التنفيذ" },
  COMPLETED: { en: "Completed", ar: "مكتمل" },
  REJECTED: { en: "Rejected", ar: "مرفوض" },
  CANCELLED: { en: "Cancelled", ar: "ملغي" },
};

function csvCell(v: unknown): string {
  return '"' + String(v ?? "").replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""') + '"';
}

/**
 * GET /api/travel-campaigns/[id]/summary
 * Staff/Admin roster summary across all active students, classified into TRAVELING,
 * NOT_TRAVELING, or NO_RESPONSE, with optional `?format=csv&lang=en|ar` export.
 */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  if (!canManageTravelCampaigns(session.user)) {
    throw forbidden("Only staff or administrators can view travel census summaries");
  }

  const { id } = await params;
  const campaign = await prisma.travelCampaign.findUnique({ where: { id } });
  if (!campaign) {
    throw notFound("Travel campaign not found");
  }

  const [students, responses] = await Promise.all([
    prisma.student.findMany({
      where: ACTIVE_STUDENT_WHERE,
      select: {
        userId: true,
        arabicName: true,
        roomNumber: true,
        address: true,
        phone: true,
        residenceStatus: true,
        program: { select: { nameEn: true, nameAr: true } },
        user: { select: { name: true, universityId: true } },
      },
      orderBy: [{ user: { name: "asc" } }],
    }),
    prisma.travelCampaignResponse.findMany({
      where: { campaignId: id },
      select: {
        studentId: true,
        status: true,
        note: true,
        linkedRequestId: true,
        updatedAt: true,
      },
    }),
  ]);

  const responseByStudent = new Map(responses.map((r) => [r.studentId, r]));

  const linkedRequestIds = responses
    .map((r) => r.linkedRequestId)
    .filter((v): v is string => Boolean(v));

  const linkedRequests = linkedRequestIds.length
    ? await prisma.documentRequest.findMany({
        where: { id: { in: linkedRequestIds } },
        select: {
          id: true,
          status: true,
          documentType: { select: { code: true } },
        },
      })
    : [];
  const requestById = new Map(linkedRequests.map((reqRow) => [reqRow.id, reqRow]));

  let travelingCount = 0;
  let notTravelingCount = 0;
  let noResponseCount = 0;

  const roster = students.map((s) => {
    const resp = responseByStudent.get(s.userId);
    const censusStatus: CensusStatus = resp ? resp.status : "NO_RESPONSE";

    if (censusStatus === "TRAVELING") travelingCount += 1;
    else if (censusStatus === "NOT_TRAVELING") notTravelingCount += 1;
    else noResponseCount += 1;

    const linkedReq = resp?.linkedRequestId ? requestById.get(resp.linkedRequestId) : undefined;

    return {
      studentId: s.userId,
      universityId: s.user.universityId ?? "",
      nameEn: s.user.name ?? "",
      nameAr: s.arabicName ?? "",
      roomNumber: s.roomNumber ?? "",
      address: s.address ?? "",
      residenceStatus: s.residenceStatus,
      programEn: s.program?.nameEn ?? "",
      programAr: s.program?.nameAr ?? "",
      phone: s.phone ?? "",
      censusStatus,
      note: resp?.note ?? null,
      linkedRequestId: resp?.linkedRequestId ?? null,
      ticketRequestStatus: linkedReq?.status ?? null,
      ticketRequestCode: linkedReq?.documentType.code ?? null,
      updatedAt: resp?.updatedAt ? resp.updatedAt.toISOString() : null,
    };
  });

  const url = new URL(req.url);
  const format = url.searchParams.get("format")?.trim().toLowerCase();
  const lang: "en" | "ar" =
    url.searchParams.get("lang")?.trim().toLowerCase() === "ar" ? "ar" : "en";

  if (format === "csv") {
    const statusFilter = url.searchParams.get("status")?.trim().toUpperCase();
    const exportRows =
      statusFilter &&
      (statusFilter === "TRAVELING" ||
        statusFilter === "NOT_TRAVELING" ||
        statusFilter === "NO_RESPONSE")
        ? roster.filter((r) => r.censusStatus === statusFilter)
        : roster;

    const headers =
      lang === "ar"
        ? [
            "الرقم الجامعي",
            "الاسم (إنجليزي)",
            "الاسم (عربي)",
            "الغرفة",
            "السكن",
            "البرنامج",
            "رقم الجوال",
            "حالة الحصر",
            "حالة طلب التذكرة",
            "ملاحظة عدم السفر",
            "آخر تحديث",
          ]
        : [
            "University ID",
            "Name EN",
            "Name AR",
            "Room",
            "Residence",
            "Program",
            "Phone",
            "Census Status",
            "Ticket Request Status",
            "Non-Traveler Note",
            "Updated At",
          ];

    const lines: string[] = [headers.map(csvCell).join(",")];
    for (const row of exportRows) {
      const residenceLabel =
        RESIDENCE_LABELS[row.residenceStatus]?.[lang] ?? row.residenceStatus;
      const programLabel =
        lang === "ar"
          ? row.programAr || row.programEn
          : row.programEn || row.programAr;
      const censusLabel = CENSUS_STATUS_LABELS[row.censusStatus][lang];
      const ticketLabel = row.ticketRequestStatus
        ? REQUEST_STATUS_LABELS[row.ticketRequestStatus]?.[lang] ?? row.ticketRequestStatus
        : "";
      const roomOrAddr =
        row.residenceStatus === "INSIDE_SAKAN"
          ? row.roomNumber
          : row.roomNumber || row.address;

      lines.push(
        [
          row.universityId,
          row.nameEn,
          row.nameAr,
          roomOrAddr,
          residenceLabel,
          programLabel,
          row.phone,
          censusLabel,
          ticketLabel,
          row.note ?? "",
          row.updatedAt ?? "",
        ]
          .map(csvCell)
          .join(","),
      );
    }

    const dateTag = new Date().toISOString().slice(0, 10);
    return new Response("\uFEFF" + lines.join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="travel-census-${dateTag}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json({
    campaign: {
      id: campaign.id,
      titleEn: campaign.titleEn,
      titleAr: campaign.titleAr,
      descriptionEn: campaign.descriptionEn,
      descriptionAr: campaign.descriptionAr,
      deadline: campaign.deadline ? campaign.deadline.toISOString() : null,
      isActive: campaign.isActive,
      createdAt: campaign.createdAt.toISOString(),
      updatedAt: campaign.updatedAt.toISOString(),
    },
    counts: {
      travelingCount,
      notTravelingCount,
      noResponseCount,
      totalActiveStudents: roster.length,
    },
    students: roster,
  });
});
