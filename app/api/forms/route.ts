import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson, requireSession } from "@/lib/server/http";
import { isStaffViewRequested, requireScope } from "@/lib/server/rbac";
import { cleanFieldConfig } from "@/lib/forms/fields";
import { cleanRadius, DEFAULT_RADIUS } from "@/lib/forms/geo";
import { cleanSchedule, scheduleState } from "@/lib/forms/schedule";
import { toAdminFormDto } from "@/lib/server/forms";
import { formatUniversityId } from "@/lib/university-id";
import { ANNOUNCEMENT_CATEGORIES } from "@/lib/server/announcements";
import type { AnnouncementCategory, Prisma } from "@/prisma/generated/prisma/client";


export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const isStaff = isStaffViewRequested(req, session.user, ["forms:read", "forms:manage"]);

  if (isStaff) {
    const forms = await prisma.form.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { submissions: true } } },
    });
    return NextResponse.json(forms.map((f) => toAdminFormDto(f, f._count.submissions)));
  }

  // Student view: published forms only + whether this student already submitted each form.
  const [forms, mySubmissions, me] = await Promise.all([
    prisma.form.findMany({
      where: { draft: false },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { submissions: true } } },
    }),
    prisma.formSubmission.findMany({
      where: { studentId: session.user.id },
      select: { formId: true, submittedAt: true },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { universityId: true },
    }),
  ]);

  const submittedMap = new Map(mySubmissions.map((s) => [s.formId, s.submittedAt.toISOString()]));

  return NextResponse.json(
    forms.map((f) => ({
      id: f.id,
      title: f.title,
      description: f.description ?? "",
      draft: f.draft,
      opensAt: f.opensAt ? f.opensAt.toISOString() : null,
      closesAt: f.closesAt ? f.closesAt.toISOString() : null,
      schedule: scheduleState(f),
      useLocation: f.useLocation,
      radius: f.radius,
      fieldCount: Array.isArray(f.fields) ? f.fields.length : 0,
      submissionCount: f._count.submissions,
      maxResponses: f.maxResponses,
      isFull: f.maxResponses !== null && f._count.submissions >= f.maxResponses,
      allowEditResponse: f.useLocation ? false : f.allowEditResponse,
      mySubmitted: submittedMap.has(f.id),
      mySubmittedAt: submittedMap.get(f.id) ?? null,
      myUniversityId: formatUniversityId(me?.universityId),
      createdAt: f.createdAt.toISOString(),
    })),
  );
});

export const POST = handle(async (req: Request) => {
  const session = await requireScope("forms:manage");
  const body = await readJson(req);

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || title.length > 120) {
    throw badRequest("Title is required and must be at most 120 characters");
  }

  const description =
    typeof body.description === "string" ? body.description.trim().slice(0, 1000) || null : null;

  if (body.useLocation !== undefined && typeof body.useLocation !== "boolean") {
    throw badRequest("useLocation must be a boolean");
  }
  const useLocation = body.useLocation !== false;

  const { latitude, longitude } = body;
  const hasPoint =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180;

  if (useLocation && !hasPoint) {
    throw badRequest("Location point is required when location check is enabled");
  }
  if (!hasPoint && (latitude !== undefined && latitude !== null)) {
    throw badRequest("Invalid coordinates");
  }

  const fields = body.fields === undefined ? [] : cleanFieldConfig(body.fields);
  if (fields === null) throw badRequest("Invalid custom fields configuration");

  const radius = body.radius === undefined ? DEFAULT_RADIUS : cleanRadius(body.radius);
  if (radius === null) throw badRequest("Radius must be a whole number between 10 and 1000 meters");

  const schedule =
    body.opensAt === undefined && body.closesAt === undefined
      ? { opensAt: null, closesAt: null }
      : cleanSchedule(body.opensAt ?? null, body.closesAt ?? null);
  if (schedule === null) throw badRequest("Invalid opening hours");

  if (body.onePerDevice !== undefined && typeof body.onePerDevice !== "boolean") {
    throw badRequest("onePerDevice must be a boolean");
  }
  const onePerDevice = body.onePerDevice !== false;

  let maxResponses: number | null = null;
  if (body.maxResponses !== undefined && body.maxResponses !== null && body.maxResponses !== "") {
    const n = Number(body.maxResponses);
    if (!Number.isInteger(n) || n < 1 || n > 100_000) {
      throw badRequest("maxResponses must be a whole number between 1 and 100000");
    }
    maxResponses = n;
  }

  if (body.autoAnnounce !== undefined && typeof body.autoAnnounce !== "boolean") {
    throw badRequest("autoAnnounce must be a boolean");
  }
  const autoAnnounce = body.autoAnnounce !== false;

  let announceCategory: AnnouncementCategory = "GENERAL";
  if (body.announceCategory !== undefined && body.announceCategory !== null) {
    const cat = String(body.announceCategory).toUpperCase() as AnnouncementCategory;
    if (!ANNOUNCEMENT_CATEGORIES.includes(cat)) {
      throw badRequest("Invalid announceCategory");
    }
    announceCategory = cat;
  }

  if (body.allowEditResponse !== undefined && typeof body.allowEditResponse !== "boolean") {
    throw badRequest("allowEditResponse must be a boolean");
  }
  // Attendance / GPS mode always disables response editing.
  const allowEditResponse = useLocation ? false : body.allowEditResponse === true;

  const created = await prisma.form.create({
    data: {
      title,
      description,
      draft: true,
      useLocation,
      latitude: hasPoint ? (latitude as number) : null,
      longitude: hasPoint ? (longitude as number) : null,
      radius,
      opensAt: schedule.opensAt,
      closesAt: schedule.closesAt,
      onePerDevice,
      maxResponses,
      autoAnnounce,
      announceCategory,
      allowEditResponse,
      fields: fields as unknown as Prisma.InputJsonValue,
      createdById: session.user.id,
    },
  });

  return NextResponse.json(toAdminFormDto(created, 0), { status: 201 });
});
