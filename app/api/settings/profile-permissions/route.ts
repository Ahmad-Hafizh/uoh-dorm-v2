import { NextResponse } from "next/server";
import { handle, readJson, requireSession } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { getProfileEditPolicy, updateProfileEditPolicy } from "@/lib/server/profile-edit-policy";

/** GET /api/settings/profile-permissions — readable by any authenticated user. */
export const GET = handle(async () => {
  await requireSession();
  const policy = await getProfileEditPolicy();
  return NextResponse.json(policy);
});

/** PATCH /api/settings/profile-permissions — Admin-only. */
export const PATCH = handle(async (req: Request) => {
  await requireScope("settings:dorm_manage");
  const body = await readJson(req);
  const updated = await updateProfileEditPolicy(body);
  return NextResponse.json(updated);
});
