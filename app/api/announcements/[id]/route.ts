import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { removeFileIfUnreferenced } from "@/lib/server/files";
import {
  assertAttachmentFilesExist,
  toAnnouncementDto,
  updateAnnouncementSchema,
} from "@/lib/server/announcements";

type Ctx = { params: Promise<{ id: string }> };

const announcementInclude = {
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
} as const;

/** PATCH /api/announcements/[id] — ADMIN / STAFF only. */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireScope("announcements:manage");
  const { id } = await params;

  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) throw notFound("Announcement not found");

  const parsed = updateAnnouncementSchema.parse(await readJson(req));

  let uniqueAttachments: string[] | undefined;
  if (parsed.attachment_file_ids !== undefined) {
    uniqueAttachments = [...new Set(parsed.attachment_file_ids)];
    await assertAttachmentFilesExist(uniqueAttachments, existing.attachmentFileIds);
  }

  if (parsed.form_id) {
    const formExists = await prisma.form.findUnique({
      where: { id: parsed.form_id },
      select: { id: true },
    });
    if (!formExists) throw badRequest("Linked form not found");
  }

  const updated = await prisma.announcement.update({
    where: { id },
    data: {
      ...(parsed.title_en !== undefined && { titleEn: parsed.title_en }),
      ...(parsed.title_ar !== undefined && { titleAr: parsed.title_ar }),
      ...(parsed.body_en !== undefined && { bodyEn: parsed.body_en }),
      ...(parsed.body_ar !== undefined && { bodyAr: parsed.body_ar }),
      ...(parsed.category !== undefined && { category: parsed.category }),
      ...(uniqueAttachments !== undefined && { attachmentFileIds: uniqueAttachments }),
      ...(parsed.pinned !== undefined && { pinned: parsed.pinned }),
      ...(parsed.form_id !== undefined && { formId: parsed.form_id }),
    },
    include: announcementInclude,
  });

  // Clean up any removed attachment blobs if no longer referenced elsewhere.
  if (uniqueAttachments !== undefined) {
    const nextSet = new Set(uniqueAttachments);
    const removed = existing.attachmentFileIds.filter((fid) => !nextSet.has(fid));
    await Promise.all(removed.map((fid) => removeFileIfUnreferenced(fid)));
  }

  const ack = await prisma.announcementAcknowledgement.findUnique({
    where: { announcementId_userId: { announcementId: id, userId: session.user.id } },
    select: { userId: true },
  });

  return NextResponse.json(
    toAnnouncementDto(updated, {
      hasAcknowledged: Boolean(ack),
      hasRespondedToForm: false,
    }),
  );
});

/** DELETE /api/announcements/[id] — ADMIN / STAFF only. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireScope("announcements:manage");
  const { id } = await params;

  const existing = await prisma.announcement.findUnique({
    where: { id },
    select: { id: true, attachmentFileIds: true },
  });
  if (!existing) throw notFound("Announcement not found");

  await prisma.announcement.delete({ where: { id } });
  await Promise.all(existing.attachmentFileIds.map((fid) => removeFileIfUnreferenced(fid)));

  return NextResponse.json({ ok: true });
});
