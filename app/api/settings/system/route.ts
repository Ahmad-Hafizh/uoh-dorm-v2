import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { handle, readJson, requireSession } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";

const FILE_ID_TOKEN = /^[a-zA-Z0-9_-]{1,128}$/;
const safeAssetRef = z
  .string()
  .min(1)
  .max(2048)
  .refine((v) => {
    if (FILE_ID_TOKEN.test(v)) return true;
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "must be a valid file ID or https:// URL")
  .nullish();

const updateSystemSettingsSchema = z.object({
  is_ticket_window_open: z.boolean().optional(),
  print_letterhead_url: safeAssetRef,
  print_logo_url: safeAssetRef,
  print_header_title_ar: z.string().max(300).nullish(),
  print_header_subtitle_ar: z.string().max(600).nullish(),
  print_header_title_en: z.string().max(300).nullish(),
  print_header_subtitle_en: z.string().max(600).nullish(),
  print_layout_style: z.enum(["standard", "custom_image"]).optional(),
  print_signature_name: z.string().max(300).nullish(),
  print_footer_text: z.string().max(600).nullish(),
});

async function getSettingsDto() {
  const [settings, ticketType] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { id: "global" } }),
    prisma.documentType.findUnique({
      where: { code: "RETURN_TICKET" },
      select: { isOpen: true },
    }),
  ]);
  return {
    id: "global",
    is_ticket_window_open: ticketType?.isOpen ?? false,
    print_letterhead_url: settings?.printLetterheadUrl ?? null,
    print_logo_url: settings?.printLogoUrl ?? null,
    print_header_title_ar: settings?.printHeaderTitleAr ?? "المملكة العربية السعودية",
    print_header_subtitle_ar:
      settings?.printHeaderSubtitleAr ??
      "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي",
    print_header_title_en: settings?.printHeaderTitleEn ?? "Kingdom of Saudi Arabia",
    print_header_subtitle_en:
      settings?.printHeaderSubtitleEn ??
      "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin",
    print_layout_style: settings?.printLayoutStyle ?? "standard",
    print_signature_name: settings?.printSignatureName ?? "مشرف الإسكان الطلابي",
    print_footer_text: settings?.printFooterText ?? null,
    updated_at: settings?.updatedAt.toISOString(),
  };
}

/** GET /api/settings/system — global print settings & return ticket window status (all auth). */
export const GET = handle(async () => {
  await requireSession();
  return NextResponse.json(await getSettingsDto());
});

/** PATCH /api/settings/system — update print settings & return ticket window (`settings:dorm_manage`). */
export const PATCH = handle(async (req: Request) => {
  await requireScope("settings:dorm_manage");
  const data = updateSystemSettingsSchema.parse(await readJson(req));

  await prisma.$transaction(async (tx) => {
    if (data.is_ticket_window_open !== undefined) {
      await tx.documentType.updateMany({
        where: { code: "RETURN_TICKET" },
        data: { isOpen: data.is_ticket_window_open },
      });
    }

    const printUpdates = {
      ...(data.print_letterhead_url !== undefined
        ? { printLetterheadUrl: data.print_letterhead_url }
        : {}),
      ...(data.print_logo_url !== undefined ? { printLogoUrl: data.print_logo_url } : {}),
      ...(data.print_header_title_ar !== undefined
        ? { printHeaderTitleAr: data.print_header_title_ar }
        : {}),
      ...(data.print_header_subtitle_ar !== undefined
        ? { printHeaderSubtitleAr: data.print_header_subtitle_ar }
        : {}),
      ...(data.print_header_title_en !== undefined
        ? { printHeaderTitleEn: data.print_header_title_en }
        : {}),
      ...(data.print_header_subtitle_en !== undefined
        ? { printHeaderSubtitleEn: data.print_header_subtitle_en }
        : {}),
      ...(data.print_layout_style !== undefined
        ? { printLayoutStyle: data.print_layout_style }
        : {}),
      ...(data.print_signature_name !== undefined
        ? { printSignatureName: data.print_signature_name }
        : {}),
      ...(data.print_footer_text !== undefined ? { printFooterText: data.print_footer_text } : {}),
    };

    if (Object.keys(printUpdates).length > 0) {
      await tx.systemSetting.upsert({
        where: { id: "global" },
        create: { id: "global", ...printUpdates },
        update: printUpdates,
      });
    }
  });

  return NextResponse.json(await getSettingsDto());
});
