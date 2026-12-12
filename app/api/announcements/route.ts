import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson, requireSession } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import {
  assertAttachmentFilesExist,
  createAnnouncementSchema,
  toAnnouncementDto,
} from "@/lib/server/announcements";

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

/** GET /api/announcements — all authenticated users. */
export const GET = handle(async () => {
  const session = await requireSession();
  const isStudent = session.user.role === "STUDENT";

  const [announcements, myAcks, myReads, myFormSubs] = await Promise.all([
    prisma.announcement.findMany({
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      include: announcementInclude,
    }),
    prisma.announcementAcknowledgement.findMany({
      where: { userId: session.user.id },
      select: { announcementId: true },
    }),
    prisma.announcementRead.findMany({
      where: { userId: session.user.id },
      select: { announcementId: true },
    }),
    isStudent
      ? prisma.formSubmission.findMany({
          where: { studentId: session.user.id },
          select: { formId: true },
        })
      : Promise.resolve([]),
  ]);

  const ackSet = new Set(myAcks.map((a) => a.announcementId));
  const readSet = new Set(myReads.map((r) => r.announcementId));
  const subSet = new Set(myFormSubs.map((s) => s.formId));

  return NextResponse.json(
    announcements.map((a) =>
      toAnnouncementDto(a, {
        hasAcknowledged: ackSet.has(a.id),
        hasSeen: isStudent ? readSet.has(a.id) : true,
        hasRespondedToForm: a.formId ? subSet.has(a.formId) : false,
      }),
    ),
  );
});

/** POST /api/announcements — ADMIN / STAFF only. */
export const POST = handle(async (req: Request) => {
  const session = await requireScope("announcements:manage");
  const parsed = createAnnouncementSchema.parse(await readJson(req));

  const uniqueAttachments = [...new Set(parsed.attachment_file_ids)];
  await assertAttachmentFilesExist(uniqueAttachments);

  if (parsed.form_id) {
    const formExists = await prisma.form.findUnique({
      where: { id: parsed.form_id },
      select: { id: true },
    });
    if (!formExists) throw badRequest("Linked form not found");
  }

  const created = await prisma.announcement.create({
    data: {
      titleEn: parsed.title_en,
      titleAr: parsed.title_ar,
      bodyEn: parsed.body_en,
      bodyAr: parsed.body_ar,
      category: parsed.category,
      attachmentFileIds: uniqueAttachments,
      pinned: parsed.pinned,
      formId: parsed.form_id ?? null,
      authorId: session.user.id,
    },
    include: announcementInclude,
  });

  return NextResponse.json(
    toAnnouncementDto(created, { hasAcknowledged: false, hasRespondedToForm: false }),
    { status: 201 },
  );
});
