import { z } from "zod";
import prisma from "@/lib/prisma";
import { HttpError } from "@/lib/server/http";
import type { Program } from "@/prisma/generated/prisma/client";

/**
 * Study programs: request parsing, response shape, and resolving a student's program from a
 * request body (by id, or by English/Arabic name so bulk uploads can use readable names).
 */

// ─── Programs API ───────────────────────────────────────────────────────────

const name = z.string().trim().min(1);

export const createProgramSchema = z.object({
  nameEn: name,
  nameAr: name.nullish().transform((v) => v ?? null),
  active: z.boolean().default(true),
});

export const updateProgramSchema = z.object({
  nameEn: name.optional(),
  nameAr: name.nullish(),
  active: z.boolean().optional(),
});

export function toProgramDto(p: Program) {
  return {
    id: p.id,
    nameEn: p.nameEn,
    nameAr: p.nameAr,
    active: p.active,
    created_at: p.createdAt.toISOString(),
    updated_at: p.updatedAt.toISOString(),
  };
}

// ─── A student's program ────────────────────────────────────────────────────

/** Program as given in a student body: by id, by name, cleared (null), or absent (undefined). */
export type ProgramRef = { id: string } | { name: string } | null | undefined;

/** Reads programId / program_id, else programStudy / program_study / program (a name). */
export function readProgramRef(body: Record<string, unknown>): ProgramRef {
  const pick = (keys: string[]) => {
    const key = keys.find((k) => Object.prototype.hasOwnProperty.call(body, k));
    if (key === undefined) return undefined;
    const v = body[key];
    if (v === null || (typeof v === "string" && v.trim() === "")) return null;
    if (typeof v !== "string") throw new HttpError(422, `${key}: must be a string`);
    return v.trim();
  };
  const id = pick(["programId", "program_id"]);
  if (id !== undefined) return id === null ? null : { id };
  const byName = pick(["programStudy", "program_study", "program"]);
  if (byName !== undefined) return byName === null ? null : { name: byName };
  return undefined;
}

/**
 * Resolves program refs to ids in one query. Unknown programs are rejected (422) so typos in a
 * bulk file don't create stray values; inactive ones too, unless the id is in `keep` (a
 * student's current program, re-sent unchanged by the edit form).
 */
export async function resolveProgramRefs(
  refs: ProgramRef[],
  keep: (string | null)[] = [],
): Promise<(string | null | undefined)[]> {
  if (!refs.some((r) => r)) return refs.map((r) => (r ? undefined : r));
  const programs = await prisma.program.findMany();
  const norm = (s: string) => s.trim().toLowerCase();

  return refs.map((ref, i) => {
    if (!ref) return ref;
    const found =
      "id" in ref
        ? programs.find((p) => p.id === ref.id)
        : programs.find(
            (p) => norm(p.nameEn) === norm(ref.name) || (p.nameAr && norm(p.nameAr) === norm(ref.name)),
          );
    const label = "id" in ref ? ref.id : ref.name;
    if (!found) throw new HttpError(422, `Unknown program: ${label}`);
    if (!found.active && found.id !== keep[i]) {
      throw new HttpError(422, `Program is no longer offered: ${found.nameEn}`);
    }
    return found.id;
  });
}
