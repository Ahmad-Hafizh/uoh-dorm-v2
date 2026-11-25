import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import type { Prisma } from "@/prisma/generated/prisma/client";
import { badRequest, handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import {
  assertFilesOwnedBy,
  createDocumentRequestSchema,
  documentRequestInclude,
  resolveDocumentType,
  toDocumentRequestDto,
  validateNewRequest,
} from "@/lib/server/documents";

/** GET /api/documents — Student sees own requests only; Staff/Admin sees all. */
export const GET = handle(async () => {
  const session = await requireSession();
  const isStaff = session.user.role === "ADMIN" || session.user.role === "STAFF";

  const rows = await prisma.documentRequest.findMany({
    where: isStaff ? undefined : { studentId: session.user.id },
    include: documentRequestInclude,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(rows.map(toDocumentRequestDto));
});

/** POST /api/documents — Student submits a new document request / order. */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const parsed = createDocumentRequestSchema.parse(await readJson(req));

  const typeRef = parsed.documentTypeId ?? parsed.request_type;
  if (!typeRef) throw badRequest("request_type or documentTypeId is required");

  const docType = await resolveDocumentType(typeRef);
  await validateNewRequest(
    session.user.id,
    docType,
    parsed.dynamic_data,
    parsed.attachment_file_ids,
  );

  // Verify student owns all attached FileRecord IDs (prevents IDOR file theft)
  const fileIdsToCheck = [...parsed.attachment_file_ids];
  if (typeof parsed.dynamic_data?.passport_file === "string" && parsed.dynamic_data.passport_file.trim()) {
    fileIdsToCheck.push(parsed.dynamic_data.passport_file.trim());
  }
  await assertFilesOwnedBy(fileIdsToCheck, session.user.id, false);

  const created = await prisma.documentRequest.create({
    data: {
      studentId: session.user.id,
      documentTypeId: docType.id,
      status: "PENDING",
      notes: parsed.notes ?? null,
      dynamicData: (parsed.dynamic_data ?? undefined) as Prisma.InputJsonValue | undefined,
      attachmentFileIds: parsed.attachment_file_ids,
    },
    include: documentRequestInclude,
  });

  return NextResponse.json(toDocumentRequestDto(created), { status: 201 });
});
