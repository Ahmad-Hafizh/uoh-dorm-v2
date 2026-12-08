import { NextResponse } from "next/server";
import { handle, requireRole } from "@/lib/server/http";
import { resolveStudentExamSchedule } from "@/lib/server/exams";

/**
 * GET /api/exams/me?termId=... — Returns the authenticated student's resolved hybrid exam
 * schedule (auto-matched from ExamMasterEntry + personal StudentExamOverride), Ta'arudh
 * conflict detection, dorm bus recommendations, and summary stats. STUDENT-only (anti-IDOR).
 */
export const GET = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const { searchParams } = new URL(req.url);
  const termId = searchParams.get("termId")?.trim() || null;

  const data = await resolveStudentExamSchedule(session.user.id, termId);

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
});
