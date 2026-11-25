import { NextResponse } from "next/server";
import { handle, requireSession } from "@/lib/server/http";
import { requireAccessibleFile, toFileMetaDto } from "@/lib/server/files";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/files/[id] — file metadata (IDOR-protected). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const file = await requireAccessibleFile((await params).id, session);
  return NextResponse.json(toFileMetaDto(file));
});
