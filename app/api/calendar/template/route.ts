import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { buildCalendarTemplateWorkbook } from "@/lib/server/calendar-import";

/**
 * GET /api/calendar/template?lang=en|ar — Download canonical 15-column `.xlsx` template
 * for bulk importing AcademicCalendarEvent entries. ADMIN & STAFF only.
 */
export const GET = handle(async (req: Request) => {
  await requireScope("calendar:manage");
  const { searchParams } = new URL(req.url);
  const lang: "en" | "ar" = searchParams.get("lang")?.toLowerCase() === "ar" ? "ar" : "en";

  const buffer = await buildCalendarTemplateWorkbook(lang);

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="uoh-academic-calendar-template-${lang}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
});
