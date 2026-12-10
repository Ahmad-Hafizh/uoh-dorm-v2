import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest } from "@/lib/server/http";
import type {
  Complaint,
  ComplaintCategory,
  ComplaintMessage,
} from "@/prisma/generated/prisma/client";

const fileIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(120),
  description: z.string().trim().max(500).nullable().optional(),
  is_active: z.boolean().optional().default(true),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  is_active: z.boolean().optional(),
});

export const createComplaintSchema = z.object({
  category_id: z.string().trim().min(1, "Category is required").max(64),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().min(1, "Description is required").max(5000),
  location_details: z.string().trim().max(300).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional().default("MEDIUM"),
  attachments: z.array(fileIdSchema).max(5).optional().default([]),
});

export const updateComplaintSchema = z.object({
  status: z.enum(["PENDING", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "REJECTED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  assigned_to_id: z.string().trim().min(1).max(64).nullable().optional(),
});

export const createMessageSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(5000),
  is_internal_note: z.boolean().optional().default(false),
  attachments: z.array(fileIdSchema).max(5).optional().default([]),
});

/**
 * Verifies attachment FileRecord IDs:
 * - Students may only attach files they uploaded themselves (anti-IDOR, uniform 400 to prevent file ID probing).
 * - Only complaint/general files are accepted (never private student passport/iqomah scans).
 */
export async function assertComplaintAttachmentsAllowed(
  fileIds: string[],
  userId: string,
  isStaff: boolean,
) {
  if (!fileIds.length) return;
  const unique = [...new Set(fileIds)];
  const files = await prisma.fileRecord.findMany({
    where: {
      id: { in: unique },
      kind: { in: ["complaint", "general"] },
      ...(isStaff ? {} : { uploadedById: userId }),
    },
    select: { id: true },
  });
  if (files.length !== unique.length) {
    throw badRequest("One or more attachment files are invalid or unavailable");
  }
}

export function toCategoryDto(c: ComplaintCategory) {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    is_active: c.isActive,
  };
}

export type MessageWithSender = ComplaintMessage & {
  sender: { name: string; role: string } | null;
};

export function toMessageDto(m: MessageWithSender) {
  return {
    id: m.id,
    complaint_id: m.complaintId,
    sender_id: m.senderId,
    sender_name: m.sender?.name ?? null,
    sender_role: m.sender?.role.toLowerCase() ?? null,
    message: m.message,
    attachments: m.attachments,
    is_internal_note: m.isInternalNote,
    created_at: m.createdAt.toISOString(),
  };
}

export type ComplaintWithRelations = Complaint & {
  category: { name: string };
  student: { roomNumber?: string | null; user: { name: string; email: string | null } };
  assignedTo: { name: string } | null;
  _count?: { messages: number };
  messages?: MessageWithSender[];
};

export function toComplaintDto(c: ComplaintWithRelations, isStaff: boolean) {
  return {
    id: c.id,
    ticket_number: c.ticketNumber,
    title: c.title,
    description: c.description,
    location_details: c.locationDetails,
    attachments: c.attachments,
    status: c.status,
    priority: c.priority,
    category_id: c.categoryId,
    category_name: c.category.name,
    student_id: c.studentId,
    student_name: c.student.user.name,
    student_room: c.student.roomNumber ?? null,
    ...(isStaff ? { student_email: c.student.user.email ?? undefined } : {}),
    assigned_to_id: c.assignedToId,
    assigned_to_name: c.assignedTo?.name ?? null,
    created_at: c.createdAt.toISOString(),
    updated_at: c.updatedAt.toISOString(),
    messages_count: c._count?.messages ?? c.messages?.length ?? 0,
    ...(c.messages ? { messages: c.messages.map(toMessageDto) } : {}),
  };
}
