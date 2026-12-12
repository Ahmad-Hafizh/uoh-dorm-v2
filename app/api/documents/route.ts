import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import type { Prisma } from "@/prisma/generated/prisma/client";
import { badRequest, handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import {
  assertFilesOwnedBy,
  buildStudentSnapshotAndVerifyVault,
  createDocumentRequestSchema,
  documentRequestInclude,
  maybeSaveIbanToVault,
  prepareRequestDynamicData,
  resolveDocumentType,
  toDocumentRequestDto,
  validateNewRequest,
} from "@/lib/server/documents";
import { canReadDocuments } from "@/lib/server/documents-rbac";
import { isStaffViewRequested } from "@/lib/server/rbac";
import { extractDynamicFileIds, toCatalogServiceCode } from "@/lib/documents/service-registry";

/** GET /api/documents — Student sees own requests only; Staff/Admin with document scope sees all when requested. */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const isStaff =
    isStaffViewRequested(req, session.user, [
      "documents:read",
      "documents:process",
      "documents:export",
    ]) && canReadDocuments(session.user);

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
  const validatedDynamicData = prepareRequestDynamicData(docType.code, parsed.dynamic_data);

  const dynamicFileIds = extractDynamicFileIds(validatedDynamicData);
  const combinedAttachmentIds = [...new Set([...parsed.attachment_file_ids, ...dynamicFileIds])];

  await validateNewRequest(
    session.user.id,
    docType,
    validatedDynamicData,
    combinedAttachmentIds,
  );

  // Verify student owns all attached FileRecord IDs (including Vault files linked to StudentDocument)
  await assertFilesOwnedBy(combinedAttachmentIds, session.user.id, false);

  // Enforce required Passport/Residency Vault scans & capture point-in-time snapshot
  const studentSnapshot = await buildStudentSnapshotAndVerifyVault(
    session.user.id,
    docType.code,
  );

  const created = await prisma.documentRequest.create({
    data: {
      studentId: session.user.id,
      documentTypeId: docType.id,
      status: "PENDING",
      notes: parsed.notes ?? null,
      dynamicData: validatedDynamicData as Prisma.InputJsonValue,
      studentSnapshot: studentSnapshot as unknown as Prisma.InputJsonValue,
      attachmentFileIds: combinedAttachmentIds,
    },
    include: documentRequestInclude,
  });

  // Best-effort IBAN Vault upsert (ignores P2002 collisions silently)
  await maybeSaveIbanToVault(session.user.id, docType.code, validatedDynamicData);

  // Best-effort auto-link active seasonal travel census campaigns on ticket request submission
  const canonicalCode = toCatalogServiceCode(docType.code);
  if (canonicalCode === "RETURN_TICKET" || canonicalCode === "ONE_WAY_TICKET") {
    try {
      const now = new Date();
      const activeCampaigns = await prisma.travelCampaign.findMany({
        where: {
          isActive: true,
          OR: [{ deadline: null }, { deadline: { gte: now } }],
        },
        select: { id: true },
      });
      if (activeCampaigns.length > 0) {
        await Promise.all(
          activeCampaigns.map((c) =>
            prisma.travelCampaignResponse.upsert({
              where: {
                campaignId_studentId: {
                  campaignId: c.id,
                  studentId: session.user.id,
                },
              },
              create: {
                campaignId: c.id,
                studentId: session.user.id,
                status: "TRAVELING",
                linkedRequestId: created.id,
              },
              update: {
                status: "TRAVELING",
                linkedRequestId: created.id,
              },
            }),
          ),
        );
      }
    } catch (err) {
      console.error("[travel-campaign auto-link]", err);
    }
  }

  return NextResponse.json(toDocumentRequestDto(created), { status: 201 });
});
