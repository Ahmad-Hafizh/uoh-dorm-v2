import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, HttpError, requireRole } from "@/lib/server/http";
import { detectAllowedMime, MAX_SCHEDULE_FILE_BYTES } from "@/lib/server/files";
import { normalizeUniversityId } from "@/lib/university-id";
import { parseUohSchedulePdf } from "@/lib/schedule/pdf-parser";

const MAX_PARSE_BODY_BYTES = MAX_SCHEDULE_FILE_BYTES + 256 * 1024;
const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

const parseRateBuckets = new Map<string, number[]>();

function checkParseRateLimit(userId: string) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (parseRateBuckets.get(userId) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    parseRateBuckets.set(userId, timestamps);
    throw new HttpError(429, "Too many PDF parse requests; please wait a few minutes and try again");
  }

  timestamps.push(now);
  parseRateBuckets.set(userId, timestamps);

  // Opportunistic cleanup to keep the in-memory map bounded
  if (parseRateBuckets.size > 500) {
    for (const [key, list] of parseRateBuckets) {
      if (list.every((t) => t <= cutoff)) {
        parseRateBuckets.delete(key);
      }
    }
  }
}

/**
 * POST /api/schedules/parse-pdf — parses an uploaded University of Ha'il schedule PDF in-memory
 * (Banner 9 SSB Detail or Banner Classic Grid) without writing to storage or the database.
 * STUDENT-only, rate limited (10 req / 5 min per user), strict 2 MB & %PDF- magic-bytes validation.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  checkParseRateLimit(session.user.id);

  const contentLength = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(contentLength) && contentLength > MAX_PARSE_BODY_BYTES) {
    throw new HttpError(413, "file: schedule PDF exceeds 2 MB maximum size");
  }

  const form = await req.formData().catch(() => null);
  if (!form) throw badRequest("Expected multipart/form-data");

  const entry = form.get("file");
  if (!(entry instanceof File)) throw badRequest("file: required");
  if (entry.size <= 0) throw badRequest("file: empty file");
  if (entry.size > MAX_SCHEDULE_FILE_BYTES) {
    throw new HttpError(413, "file: schedule PDF exceeds 2 MB maximum size");
  }

  const declaredType = (entry.type ?? "").trim().toLowerCase();
  if (declaredType && declaredType !== "application/pdf") {
    throw new HttpError(415, "file: only application/pdf files are supported");
  }

  const buffer = Buffer.from(await entry.arrayBuffer());
  if (buffer.length > MAX_SCHEDULE_FILE_BYTES) {
    throw new HttpError(413, "file: schedule PDF exceeds 2 MB maximum size");
  }

  const verifiedMime = detectAllowedMime(buffer);
  if (verifiedMime !== "application/pdf") {
    throw new HttpError(415, "file: invalid PDF header (expected %PDF-)");
  }

  const result = await parseUohSchedulePdf(buffer);

  // Cross-check extracted university ID against the signed-in student's universityId
  if (result.metadata.studentUniversityId) {
    const userRecord = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { universityId: true },
    });
    const ownId = userRecord?.universityId ? normalizeUniversityId(userRecord.universityId) : "";
    const parsedId = normalizeUniversityId(result.metadata.studentUniversityId);
    if (ownId && parsedId && ownId !== parsedId) {
      result.warnings.push({
        code: "UNIVERSITY_ID_MISMATCH",
        detail: `PDF ID ${parsedId} does not match your account ID ${ownId}`,
      });
    }
  }

  return NextResponse.json(result);
});
