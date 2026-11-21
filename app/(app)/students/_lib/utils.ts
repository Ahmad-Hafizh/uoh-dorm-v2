import { z } from "zod";
import { ResidencyType, StudentFormData } from "./types";

/** Detect ResidencyType from first digit of residency_number */
export function detectResidencyType(num?: string): ResidencyType | null {
  if (!num) return null;
  if (num.startsWith("2")) return "IQOMAH";
  if (num.startsWith("3") || num.startsWith("4")) return "STUDENT_VISA";
  return null;
}
export const customZodResolver =
  (schema: z.ZodType<StudentFormData>, isEditing: boolean) => async (data: StudentFormData) => {
    const result = schema.safeParse(data);
    const errors: Record<string, { type: string; message: string }> = {};

    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0] as string;
        if (!errors[field]) {
          errors[field] = { type: issue.code, message: issue.message };
        }
      }
    }

    if (!isEditing) {
      if (!data.email || !data.email.trim()) {
        errors.email = { type: "required", message: "Email is required" };
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        errors.email = { type: "invalid", message: "Invalid email format" };
      }
      if (!data.password || !data.password.trim()) {
        errors.password = { type: "required", message: "Password is required" };
      }
    }

    if (
      data.residenceStatus === "INSIDE_SAKAN" &&
      (!data.room_number || !data.room_number.trim())
    ) {
      errors.room_number = { type: "required", message: "Room number is required" };
    }
    if (data.residenceStatus === "OUTSIDE_SAKAN" && (!data.address || !data.address.trim())) {
      errors.address = { type: "required", message: "Address is required" };
    }

    if (Object.keys(errors).length > 0) {
      return { values: {}, errors };
    }

    return { values: result.data || data, errors: {} };
  };
