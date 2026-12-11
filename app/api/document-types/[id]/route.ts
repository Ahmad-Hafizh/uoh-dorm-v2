import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forbidden, handle, notFound, readJson, requireSession } from "@/lib/server/http";
import { updateDocumentTypeSchema } from "@/lib/server/documents";
import { canManageDocumentTypes } from "@/lib/server/documents-rbac";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/document-types/[id] — edit any type (including System flags & labels) (ADMIN, STAFF). */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  if (!canManageDocumentTypes(session.user, "update")) {
    throw forbidden();
  }
  const { id } = await params;
  const existing = await prisma.documentType.findUnique({ where: { id } });
  if (!existing) throw notFound("Document type not found");

  const data = updateDocumentTypeSchema.parse(await readJson(req));
  const updated = await prisma.documentType.update({ where: { id }, data });
  return NextResponse.json(updated);
});

/** DELETE /api/document-types/[id] — delete a custom document type (ADMIN only; system types protected). */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  if (!canManageDocumentTypes(session.user, "delete")) {
    throw forbidden();
  }
  const { id } = await params;
  const existing = await prisma.documentType.findUnique({ where: { id } });
  if (!existing) throw notFound("Document type not found");
  if (existing.isSystem) {
    throw forbidden("System document types cannot be deleted; deactivate them instead");
  }
  await prisma.documentType.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
