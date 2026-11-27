import { z } from "zod";
import prisma from "@/lib/prisma";
import type { Prisma } from "@/prisma/generated/prisma/client";
import { DEFAULT_PROFILE_EDIT_POLICY, type ProfileEditPolicy } from "@/lib/profile-edit-policy";

export const profileEditPolicySchema = z.object({
  allowArabicName: z.boolean().optional(),
  allowEnglishName: z.boolean().optional(),
  allowPhone: z.boolean().optional(),
  allowNationality: z.boolean().optional(),
  allowUniversityId: z.boolean().optional(),
  allowProgramStudy: z.boolean().optional(),
  allowAcademicYear: z.boolean().optional(),
  allowArrivalDate: z.boolean().optional(),
  allowResidenceStatus: z.boolean().optional(),
  allowRoomNumber: z.boolean().optional(),
  allowAddress: z.boolean().optional(),
  allowPassportInfo: z.boolean().optional(),
  allowIqamahInfo: z.boolean().optional(),
  allowDocumentsUpload: z.boolean().optional(),
});

function normalizePolicy(raw: unknown): ProfileEditPolicy {
  const parsed = profileEditPolicySchema.safeParse(raw ?? {});
  const data = parsed.success ? parsed.data : {};
  return {
    ...DEFAULT_PROFILE_EDIT_POLICY,
    ...data,
    // Security invariants: University ID is immutable, and Passport/Iqamah metadata are managed via /documents.
    allowUniversityId: false,
    allowPassportInfo: false,
    allowIqamahInfo: false,
  };
}

/** Loads the active student self-edit policy from SystemSetting (falls back to defaults). */
export async function getProfileEditPolicy(): Promise<ProfileEditPolicy> {
  const row = await prisma.systemSetting.findUnique({
    where: { id: "global" },
    select: { profileEditPermissions: true },
  });
  return normalizePolicy(row?.profileEditPermissions);
}

/** Validates and persists the global student self-edit policy (Admin-only via API route). */
export async function updateProfileEditPolicy(input: unknown): Promise<ProfileEditPolicy> {
  const patch = profileEditPolicySchema.parse(input);
  const current = await getProfileEditPolicy();
  const next: ProfileEditPolicy = {
    ...current,
    ...patch,
    allowUniversityId: false,
    allowPassportInfo: false,
    allowIqamahInfo: false,
  };

  await prisma.systemSetting.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      profileEditPermissions: next as unknown as Prisma.InputJsonValue,
    },
    update: {
      profileEditPermissions: next as unknown as Prisma.InputJsonValue,
    },
  });

  return next;
}
