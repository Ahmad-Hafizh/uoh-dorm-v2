import { z } from "zod";
import { badRequest } from "@/lib/server/http";

export const ACTIVE_STUDENT_WHERE = {
  academicStatus: "ACTIVE" as const,
  user: {
    role: "STUDENT" as const,
    OR: [{ banned: false }, { banned: null }],
  },
};

const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an optional campaign deadline string.
 * - `undefined` -> `undefined` (omitted on PATCH)
 * - `null` or `""` -> `null` (clears deadline)
 * - `YYYY-MM-DD` -> end of day in Asia/Riyadh (+03:00)
 * - ISO datetime string -> parsed Date
 */
export function parseOptionalDeadline(raw: string | null | undefined): Date | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (ISO_DAY_RE.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map(Number);
    const check = new Date(Date.UTC(y, m - 1, d));
    if (
      Number.isNaN(check.getTime()) ||
      check.getUTCFullYear() !== y ||
      check.getUTCMonth() !== m - 1 ||
      check.getUTCDate() !== d
    ) {
      throw badRequest("deadline: invalid calendar date");
    }
    return new Date(`${trimmed}T23:59:59.999+03:00`);
  }

  const dt = new Date(trimmed);
  if (Number.isNaN(dt.getTime())) {
    throw badRequest("deadline: must be a valid ISO date or datetime string");
  }
  return dt;
}

export const createCampaignSchema = z.object({
  titleEn: z.string().trim().min(1, "English title is required").max(200),
  titleAr: z.string().trim().min(1, "Arabic title is required").max(200),
  descriptionEn: z.string().trim().max(2000).nullish(),
  descriptionAr: z.string().trim().max(2000).nullish(),
  deadline: z.string().trim().max(64).nullish(),
  isActive: z.boolean().optional(),
});

export const updateCampaignSchema = z.object({
  titleEn: z.string().trim().min(1).max(200).optional(),
  titleAr: z.string().trim().min(1).max(200).optional(),
  descriptionEn: z.string().trim().max(2000).nullish(),
  descriptionAr: z.string().trim().max(2000).nullish(),
  deadline: z.string().trim().max(64).nullish(),
  isActive: z.boolean().optional(),
});

export const respondCampaignSchema = z.object({
  status: z.enum(["TRAVELING", "NOT_TRAVELING"]),
  note: z.string().trim().max(1000).nullish(),
});
