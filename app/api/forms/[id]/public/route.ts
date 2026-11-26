import { NextResponse } from "next/server";
import { findPublicForm, toPublicFormDto, withTransientRetry } from "@/lib/server/forms";


type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const form = await withTransientRetry(() => findPublicForm(id));
    if (!form) {
      return NextResponse.json({ detail: "Form not found", code: "notConfigured" }, { status: 404 });
    }
    return NextResponse.json(toPublicFormDto(form), {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=5, stale-while-revalidate=10",
      },
    });
  } catch (error) {
    console.error("[api/forms/public]", error);
    return NextResponse.json({ detail: "Service temporarily unavailable", code: "unavailable" }, { status: 503 });
  }
}
