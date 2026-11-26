import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { handle, readJson } from "@/lib/server/http";
import {
  findPublicForm,
  insertFormSubmission,
  resolveDormStudent,
  withTransientRetry,
} from "@/lib/server/forms";
import { deviceFor } from "@/lib/server/device";
import { checkPosition } from "@/lib/forms/geo";
import { scheduleState } from "@/lib/forms/schedule";
import { cleanSubmission, fieldsOf } from "@/lib/forms/fields";
import { normalizeUniversityId } from "@/lib/university-id";

type Ctx = { params: Promise<{ id: string }> };

const SUBMIT_STATUS = {
  duplicate: 409,
  deviceUsed: 409,
  closed: 403,
  formChanged: 409,
} as const;

// Per-instance failed-lookup throttle to deter automated University ID enumeration
// without impacting legitimate bursts of valid student check-ins.
const MISS_WINDOW_MS = 10 * 60 * 1000;
const MAX_MISSES_PER_WINDOW = 15;
const missTracker = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: Request): string {
  const fwd = req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0]?.trim() || "local").slice(0, 64);
}

function isThrottled(key: string): boolean {
  const entry = missTracker.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    missTracker.delete(key);
    return false;
  }
  return entry.count >= MAX_MISSES_PER_WINDOW;
}

function recordMiss(key: string) {
  const now = Date.now();
  if (missTracker.size > 2000) missTracker.clear();
  const entry = missTracker.get(key);
  if (!entry || now > entry.resetAt) {
    missTracker.set(key, { count: 1, resetAt: now + MISS_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const ipKey = clientKey(req);
  if (isThrottled(ipKey)) {
    return NextResponse.json(
      { code: "rateLimit", detail: "Too many invalid attempts. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  const body = await readJson(req);

  const form = await withTransientRetry(() => findPublicForm(id));
  if (!form) {
    return NextResponse.json({ code: "notConfigured", detail: "Form not found" }, { status: 404 });
  }
  if (form.draft) {
    return NextResponse.json({ code: "notPublished", detail: "Form is not published yet" }, { status: 403 });
  }

  const sch = scheduleState(form);
  if (sch.state !== "open") {
    return NextResponse.json({ code: sch.state, at: sch.at, detail: "Form is not currently open" }, { status: 403 });
  }

  // Validate University ID + custom field answers.
  const cleaned = cleanSubmission(fieldsOf(form), {
    universityId: body.universityId,
    answers: body.answers,
  });
  if ("field" in cleaned) {
    return NextResponse.json(
      {
        code: "invalid",
        field: cleaned.field,
        problem: cleaned.problem,
        detail: `Invalid field: ${cleaned.field}`,
      },
      { status: 400 },
    );
  }

  // If the caller is signed in as a STUDENT, require their submitted ID to match their own account.
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (session?.user && session.user.role === "STUDENT") {
    const ownId = session.user.username ? normalizeUniversityId(session.user.username) : null;
    if (ownId && ownId !== cleaned.universityId) {
      return NextResponse.json(
        {
          code: "invalid",
          field: "universityId",
          problem: "format",
          detail: "Signed-in students can only submit using their own University ID",
        },
        { status: 403 },
      );
    }
  }

  // Check existing device cookie before DB student lookup to block probing from already-used devices.
  const device = deviceFor(req.headers.get("cookie"));
  if (form.onePerDevice && !device.setCookie) {
    const used = await prisma.formSubmission.findUnique({
      where: { formId_deviceId: { formId: form.id, deviceId: device.id } },
      select: { id: true },
    });
    if (used) {
      return NextResponse.json({ code: "deviceUsed", detail: "deviceUsed" }, { status: 409 });
    }
  }

  // Re-verify fresh GPS when location check is enabled.
  const point = {
    latitude: body.latitude as number,
    longitude: body.longitude as number,
    accuracy: body.accuracy as number,
  };
  let verifiedPoint: { latitude: number; longitude: number; accuracy: number } | null = null;
  if (form.useLocation) {
    if (form.latitude === null || form.longitude === null) {
      return NextResponse.json({ code: "notConfigured", detail: "Location is not configured" }, { status: 409 });
    }
    const geo = checkPosition(point, {
      latitude: form.latitude,
      longitude: form.longitude,
      radius: form.radius,
    });
    if (!geo.ok) {
      if (geo.reason === "invalid") {
        return NextResponse.json({ code: "gps", detail: "Invalid GPS coordinates" }, { status: 400 });
      }
      return NextResponse.json(
        {
          code: geo.reason,
          distance: geo.distance,
          accuracy: geo.accuracy,
          detail: geo.reason === "weakSignal" ? "Weak GPS signal" : "Outside check-in area",
        },
        { status: 400 },
      );
    }
    verifiedPoint = point;
  }

  // Resolve registered dorm student strictly server-side (never exposes student PII to public callers).
  const student = await withTransientRetry(() => resolveDormStudent(cleaned.universityId));
  if (!student) {
    recordMiss(ipKey);
    return NextResponse.json(
      {
        code: "studentNotFound",
        field: "universityId",
        detail: "University ID was not found in dormitory student records",
      },
      { status: 404 },
    );
  }

  const submissionId =
    typeof body.submissionId === "string" && /^[A-Za-z0-9-]{16,64}$/.test(body.submissionId)
      ? body.submissionId
      : randomUUID();

  const outcome = await withTransientRetry(() =>
    insertFormSubmission(form, student, {
      answers: cleaned.answers,
      position: verifiedPoint,
      deviceId: device.id,
      submissionId,
    }),
  );

  const res =
    outcome === "inserted" || outcome === "replayed"
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ code: outcome, detail: outcome }, { status: SUBMIT_STATUS[outcome] });

  if (device.setCookie) {
    res.headers.append("Set-Cookie", device.setCookie);
  }
  return res;
});
