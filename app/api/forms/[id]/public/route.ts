import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import {
  findPublicForm,
  resolveStudentPrefillProfile,
  toPublicFormDto,
  withTransientRetry,
} from "@/lib/server/forms";
import { fieldsOf, type AnswerValue } from "@/lib/forms/fields";
import { resolveLockedProfileAnswers } from "@/lib/forms/prefill";
import { formatUniversityId } from "@/lib/university-id";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const form = await withTransientRetry(() => findPublicForm(id));
    if (!form) {
      return NextResponse.json({ detail: "Form not found", code: "notConfigured" }, { status: 404 });
    }

    const hasCookie = Boolean(req.headers.get("cookie"));
    const [submissionCount, session] = await Promise.all([
      prisma.formSubmission.count({ where: { formId: form.id } }),
      hasCookie
        ? auth.api
            .getSession({ headers: req.headers, query: { disableCookieCache: true } })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    let mySubmission: { id: string; answers: Record<string, AnswerValue>; submittedAt: string } | null = null;
    let myUniversityId: string | null = null;
    let lockedAnswers: Record<string, string> = {};

    // Respect mustChangePassword quarantine: never expose profile data or submission state
    // until the student has replaced their initial password.
    if (
      session?.user &&
      session.user.role === "STUDENT" &&
      !session.user.mustChangePassword &&
      !form.draft
    ) {
      const [existing, profile] = await Promise.all([
        prisma.formSubmission.findFirst({
          where: { formId: form.id, studentId: session.user.id },
          select: { id: true, answers: true, submittedAt: true },
        }),
        resolveStudentPrefillProfile(session.user.id),
      ]);
      if (profile) {
        myUniversityId = formatUniversityId(profile.universityId) ?? profile.universityId;
        // Data minimization: compute and return ONLY values for fields present on this form.
        lockedAnswers = resolveLockedProfileAnswers(fieldsOf(form), profile);
      }
      if (existing) {
        mySubmission = {
          id: existing.id,
          answers: (existing.answers ?? {}) as Record<string, AnswerValue>,
          submittedAt: existing.submittedAt.toISOString(),
        };
      }
    }

    return NextResponse.json(
      toPublicFormDto(form, { submissionCount, mySubmission, myUniversityId, lockedAnswers }),
      {
        headers: {
          "Cache-Control": session?.user
            ? "private, no-store"
            : "public, max-age=0, s-maxage=5, stale-while-revalidate=10",
          Vary: "Cookie",
        },
      },
    );
  } catch (error) {
    console.error("[api/forms/public]", error);
    return NextResponse.json(
      { detail: "Service temporarily unavailable", code: "unavailable" },
      { status: 503 },
    );
  }
}
