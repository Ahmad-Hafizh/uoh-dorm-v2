import { z } from "zod";
import { hasScope } from "@/lib/rbac-shared";
import prisma from "@/lib/prisma";
import { badRequest } from "@/lib/server/http";
import { scheduleState } from "@/lib/forms/schedule";
import type { Announcement, AnnouncementCategory, Form } from "@/prisma/generated/prisma/client";

export const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  "GENERAL",
  "URGENT",
  "TRANSPORT",
  "IMMIGRATION",
  "EVENT",
];

const fileIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

export const createAnnouncementSchema = z.object({
  title_en: z.string().trim().min(1, "English title is required").max(200),
  title_ar: z.string().trim().min(1, "Arabic title is required").max(200),
  body_en: z.string().trim().min(1, "English body is required").max(10000),
  body_ar: z.string().trim().min(1, "Arabic body is required").max(10000),
  category: z.enum(["GENERAL", "URGENT", "TRANSPORT", "IMMIGRATION", "EVENT"]).default("GENERAL"),
  attachment_file_ids: z.array(fileIdSchema).max(2).optional().default([]),
  pinned: z.boolean().optional().default(false),
  form_id: z.string().trim().min(1).max(64).nullable().optional(),
});

export const updateAnnouncementSchema = z.object({
  title_en: z.string().trim().min(1).max(200).optional(),
  title_ar: z.string().trim().min(1).max(200).optional(),
  body_en: z.string().trim().min(1).max(10000).optional(),
  body_ar: z.string().trim().min(1).max(10000).optional(),
  category: z.enum(["GENERAL", "URGENT", "TRANSPORT", "IMMIGRATION", "EVENT"]).optional(),
  attachment_file_ids: z.array(fileIdSchema).max(2).optional(),
  pinned: z.boolean().optional(),
  form_id: z.string().trim().min(1).max(64).nullable().optional(),
});

/**
 * Verifies every newly attached FileRecord ID exists, is tagged as an announcement upload,
 * and was uploaded by an ADMIN or STAFF user. Prevents private student documents
 * (passport/iqomah/request files/result letters) from ever being exposed to all students
 * via an announcement. Already-attached IDs on an edited announcement are preserved.
 */
export async function assertAttachmentFilesExist(
  fileIds: string[],
  existingAttachmentIds: string[] = [],
) {
  if (!fileIds.length) return;
  const existingSet = new Set(existingAttachmentIds);
  const newlyAttached = [...new Set(fileIds)].filter((id) => !existingSet.has(id));
  if (!newlyAttached.length) return;
  const records = await prisma.fileRecord.findMany({
    where: {
      id: { in: newlyAttached },
      kind: { in: ["announcement", "announcements"] },
    },
    select: {
      id: true,
      uploadedBy: { select: { role: true, staffScopes: true } },
    },
  });
  const authorizedCount = records.filter(
    (r) => r.uploadedBy && hasScope(r.uploadedBy, "announcements:manage"),
  ).length;
  if (authorizedCount !== newlyAttached.length) {
    throw badRequest("One or more attachment files are invalid or not announcement attachments");
  }
}

export type AnnouncementWithRelations = Announcement & {
  author: { name: string } | null;
  form: Pick<Form, "id" | "title" | "draft" | "opensAt" | "closesAt" | "fields"> | null;
  _count: { acknowledgements: number };
};

export function toAnnouncementDto(
  a: AnnouncementWithRelations,
  opts: {
    hasAcknowledged: boolean;
    hasSeen?: boolean;
    hasRespondedToForm: boolean;
  },
) {
  let formStatus = null;
  if (a.form) {
    const sch = scheduleState(a.form);
    const isClosed = a.form.draft || sch.state === "closed";
    const isActive = !a.form.draft && sch.state === "open";
    formStatus = {
      form_id: a.form.id,
      title: a.form.title,
      is_active: isActive,
      is_closed: isClosed,
      has_responded: opts.hasRespondedToForm,
      closes_at: a.form.closesAt ? a.form.closesAt.toISOString() : null,
      // +1 for the built-in University ID field
      question_count: (Array.isArray(a.form.fields) ? a.form.fields.length : 0) + 1,
    };
  }

  return {
    id: a.id,
    title_en: a.titleEn,
    title_ar: a.titleAr,
    body_en: a.bodyEn,
    body_ar: a.bodyAr,
    category: a.category,
    attachment_file_ids: a.attachmentFileIds,
    acknowledged_count: a._count.acknowledgements,
    has_acknowledged: opts.hasAcknowledged,
    has_seen: opts.hasSeen ?? true,
    pinned: a.pinned,
    created_at: a.createdAt.toISOString(),
    author_name: a.author?.name ?? "Dormitory Administration",
    form_id: a.formId,
    form_status: formStatus,
  };
}

/**
 * Automatically creates a bilingual linked announcement when a form is published
 * (idempotent: skips if an announcement already exists for that formId).
 */
export async function createLinkedFormAnnouncement(
  form: Pick<Form, "id" | "title" | "description" | "announceCategory">,
  authorId: string,
) {
  const existing = await prisma.announcement.findFirst({
    where: { formId: form.id },
    select: { id: true },
  });
  if (existing) return;

  const desc = form.description?.trim();
  await prisma.announcement.create({
    data: {
      titleEn: `New Form: ${form.title}`,
      titleAr: `نموذج جديد: ${form.title}`,
      bodyEn: desc
        ? `${desc}\n\nPlease complete the linked form below.`
        : `A new form "${form.title}" is now open. Please complete it using the link below.`,
      bodyAr: desc
        ? `${desc}\n\nيرجى تعبئة النموذج المرفق أدناه.`
        : `تم نشر نموذج جديد "${form.title}". يرجى تعبئته عبر الرابط أدناه.`,
      category: form.announceCategory ?? "GENERAL",
      pinned: false,
      formId: form.id,
      authorId,
    },
  });
}
