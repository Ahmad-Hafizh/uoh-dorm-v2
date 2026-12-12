import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { hasScope } from "@/lib/rbac-shared";
import { assertNotSelfAction, requireScope } from "@/lib/server/rbac";
import { cleanupUserFilesBeforeDelete } from "@/lib/server/files";
import { assertFilesOwnedBy } from "@/lib/server/documents";
import { parseUpdateStudent, studentInclude, toStudentDto } from "@/lib/server/students";

/** `{id}` is the student's user id (Student is keyed by userId). */
type Ctx = { params: Promise<{ id: string }> };

/**
 * The target must still be a STUDENT. A user promoted to STAFF/ADMIN keeps their Student row,
 * but must not be reachable here (STAFF could otherwise rename them or change their login
 * identifiers); staff accounts are managed through /api/staff.
 */
async function findStudent(id: string) {
  const student = await prisma.student.findFirst({
    where: { userId: id, user: { role: "STUDENT" } },
    include: studentInclude,
  });
  if (!student) throw notFound("Student not found");
  return student;
}

/** GET /api/students/{id} (`students:read_basic`, strips sensitive fields without `students:read_sensitive`). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireScope("students:read_basic");
  const includeSensitive = hasScope(session.user, "students:read_sensitive");
  return NextResponse.json(toStudentDto(await findStudent((await params).id), { includeSensitive }));
});

/** PATCH /api/students/{id} — update profile (`students:manage`, anti-self-action enforced). */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireScope("students:manage");
  const targetId = (await params).id;
  const selfBlocked = assertNotSelfAction(session.user, targetId);
  if (selfBlocked) return selfBlocked;

  const current = await findStudent(targetId);
  const rawBody = await readJson(req);
  const canSensitive = hasScope(session.user, "students:read_sensitive");
  const sanitizedBody = canSensitive
    ? rawBody
    : Object.fromEntries(
        Object.entries(rawBody).filter(
          ([key]) =>
            ![
              "adminNotes",
              "passportNumber",
              "passport_number",
              "passportExpiry",
              "passport_expiry",
              "passportIssueDate",
              "passport_issue_date",
              "passportIssuingOffice",
              "passport_issuing_office",
              "passportFileUrl",
              "passport_file_url",
              "passport_file_id",
              "residencyNumber",
              "residency_number",
              "iqomah_number",
              "residencyExpiry",
              "residency_expiry",
              "iqomah_expiry",
              "residencyFileUrl",
              "residency_file_url",
              "residency_file_id",
              "iqomah_file_id",
              "photoUrl",
              "photo_url",
              "highSchoolCertificateUrl",
              "high_school_certificate_url",
              "bankIbanLetterUrl",
              "bank_iban_letter_url",
              "universityCardUrl",
              "university_card_url",
              "universityCardIssueDate",
              "university_card_issue_date",
              "universityCardExpiry",
              "university_card_expiry",
            ].includes(key),
        ),
      );
  const { data, user, referencedFileIds } = await parseUpdateStudent(sanitizedBody, current, {
    self: false,
  });
  if (referencedFileIds.length) {
    await assertFilesOwnedBy(referencedFileIds, session.user.id, true);
  }

  const [student] = await prisma.$transaction([
    prisma.student.update({ where: { userId: current.userId }, data, include: studentInclude }),
    ...(user ? [prisma.user.update({ where: { id: current.userId }, data: user })] : []),
  ]);
  return NextResponse.json(toStudentDto(student, { includeSensitive: canSensitive }));
});

/**
 * DELETE /api/students/{id} (ADMIN) — removes the user through Better Auth's admin API;
 * the student profile, sessions and accounts cascade with it.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const student = await findStudent((await params).id);
  await cleanupUserFilesBeforeDelete(student.userId);
  await auth.api.removeUser({ headers: await headers(), body: { userId: student.userId } });
  return NextResponse.json({ ok: true });
});
