import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireSession } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { getPermissionSettings, permissionSettingsSchema } from "@/lib/server/permissions";

/** GET /api/settings/permissions — Authenticated users read default permission settings. */
export const GET = handle(async () => {
  await requireSession();
  const settings = await getPermissionSettings();
  return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } });
});

/** PATCH /api/settings/permissions — ADMIN updates default approval note for permissions. */
export const PATCH = handle(async (req: Request) => {
  await requireScope("settings:dorm_manage");
  const parsed = permissionSettingsSchema.parse(await readJson(req));

  await prisma.systemSetting.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      permissionDefaultApprovalNote: parsed.default_approval_note || null,
    },
    update: {
      permissionDefaultApprovalNote: parsed.default_approval_note || null,
    },
  });

  return NextResponse.json(await getPermissionSettings());
});
