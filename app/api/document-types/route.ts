import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { conflict, forbidden, handle, readJson, requireSession } from "@/lib/server/http";
import { createDocumentTypeSchema, slugifyCode } from "@/lib/server/documents";
import { canManageDocumentTypes } from "@/lib/server/documents-rbac";

/** GET /api/document-types — list unified document & request types (all authenticated users). */
export const GET = handle(async () => {
  await requireSession();
  const rows = await prisma.documentType.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
  });
  return NextResponse.json(rows);
});

/** POST /api/document-types — create a new unified document/request type (ADMIN, STAFF). */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  if (!canManageDocumentTypes(session.user, "create")) {
    throw forbidden();
  }
  const parsed = createDocumentTypeSchema.parse(await readJson(req));
  const code = parsed.code ? slugifyCode(parsed.code) : slugifyCode(parsed.nameEn);
  if (!code) throw conflict("Could not derive a valid code from English name");

  const created = await prisma.documentType.create({
    data: {
      code,
      nameEn: parsed.nameEn,
      nameAr: parsed.nameAr ?? null,
      descriptionEn: parsed.descriptionEn ?? null,
      descriptionAr: parsed.descriptionAr ?? null,
      category: parsed.category,
      sortOrder: parsed.sortOrder,
      isSystem: false,
      active: parsed.active,
      canSelfUpload: parsed.canSelfUpload,
      canRequest: parsed.canRequest,
      isOpen: parsed.isOpen,
      allowMultiple: parsed.allowMultiple,
      savesToVault: parsed.savesToVault,
      hideWhenExpired: parsed.hideWhenExpired,
      iqomahOnly: parsed.iqomahOnly,
      requiresAttachment: parsed.requiresAttachment,
      requiresResultFile: parsed.requiresResultFile,
      hasNumber: parsed.hasNumber,
      hasIssueDate: parsed.hasIssueDate,
      hasExpiryDate: parsed.hasExpiryDate,
      hasIssuedBy: parsed.hasIssuedBy,
    },
  });
  return NextResponse.json(created, { status: 201 });
});
