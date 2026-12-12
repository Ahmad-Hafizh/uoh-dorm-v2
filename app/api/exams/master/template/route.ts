import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { buildExamMasterTemplateWorkbook } from "@/lib/server/exam-import";

/**
 * GET /api/exams/master/template?lang=en|ar — Download canonical `.xlsx` template
 * for bulk importing official UoH ExamMasterEntry schedules. ADMIN & STAFF only.
 */
export const GET = handle(async (req: Request) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { searchParams } = new URL(req.url);
  const lang: "en" | "ar" = searchParams.get("lang")?.toLowerCase() === "ar" ? "ar" : "en";

  const buffer = await buildExamMasterTemplateWorkbook(lang);

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="uoh-exam-master-template-${lang}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
});
