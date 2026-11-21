import { z } from "zod";
import { DEFAULT_NOTES } from "./constants";
import { PermissionFormData } from "./types";

export const isDefaultOrLegacyNote = (note?: string | null): boolean => {
  if (!note || !note.trim()) return true;
  if (note.includes("Izin sudah disetujui")) return true;
  if (note === DEFAULT_NOTES.en || note === DEFAULT_NOTES.ar) return true;
  return false;
};
// Custom Zod resolver to avoid external resolver dependency issues
export const customZodResolver = (schema: z.ZodType<PermissionFormData>) => async (data: PermissionFormData) => {
  const result = schema.safeParse(data);
  if (result.success) {
    return { values: result.data, errors: {} };
  }
  const errors: Record<string, { type: string; message: string }> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as string;
    if (!errors[field]) {
      errors[field] = { type: issue.code, message: issue.message };
    }
  }
  return { values: {}, errors };
};
// Haversine formula to calculate distance between two coordinates in meters
export function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
