import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { findPublicForm, toPublicFormDto, withTransientRetry } from "@/lib/server/forms";
import type { AnswerValue } from "@/lib/forms/fields";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const form = await withTransientRetry(() => findPublicForm(id));
    if (!form) {
      return NextResponse.json({ detail: "Form not found", code: "notConfigured" }, { status: 404 });
    }

    const [submissionCount, session] = await Promise.all([
      prisma.formSubmission.count({ where: { formId: form.id } }),
      auth.api.getSession({ headers: req.headers }).catch(() => null),
    ]);

    let mySubmission: { id: string; answers: Record<string, AnswerValue>; submittedAt: string } | null = null;
    if (session?.user && session.user.role === "STUDENT" && !form.draft) {
      const existing = await prisma.formSubmission.findFirst({
        where: { formId: form.id, studentId: session.user.id },
        select: { id: true, answers: true, submittedAt: true },
      });
      if (existing) {
        mySubmission = {
          id: existing.id,
          answers: (existing.answers ?? {}) as Record<string, AnswerValue>,
          submittedAt: existing.submittedAt.toISOString(),
        };
      }
    }

    return NextResponse.json(toPublicFormDto(form, { submissionCount, mySubmission }), {
      headers: {
        "Cache-Control": session?.user
          ? "private, no-store"
          : "public, max-age=0, s-maxage=5, stale-while-revalidate=10",
      },
    });
  } catch (error) {
    console.error("[api/forms/public]", error);
    return NextResponse.json(
      { detail: "Service temporarily unavailable", code: "unavailable" },
      { status: 503 },
    );
  }
}
