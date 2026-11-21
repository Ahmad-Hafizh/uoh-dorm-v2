import { z } from "zod";
import { GeofenceSettings, PermissionSettings } from "./types";

export const PERMISSION_TYPES = ["OUT_OF_TOWN", "OVERNIGHT", "VACATION"] as const;
export const PERMISSION_STATUSES = [
  "PENDING",
  "APPROVED",
  "ACTIVE",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
] as const;
export const DEFAULT_NOTES: Record<"en" | "ar", string> = {
  en: "Permission approved. Wishing you a safe trip and a safe return, fee amani Allah.",
  ar: "تمت الموافقة على طلب الإذن، رافقتكم السلامة وعودًا حميدًا بحفظ الله ورعايته",
};
export const defaultGeofence: GeofenceSettings = {
  enabled: true,
  name: "University of Hail Student Housing",
  latitude: 27.545,
  longitude: 41.71,
  radius_meters: 500,
};
export const defaultSettings: PermissionSettings = {
  default_approval_note: DEFAULT_NOTES.en,
};
export const permissionFormSchema = z
  .object({
    permission_type: z.enum(["OUT_OF_TOWN", "OVERNIGHT", "VACATION"]),
    start_date: z.string().min(1, "Start date is required"),
    end_date: z.string().min(1, "End date is required"),
    reason: z.string().trim().min(1, "Reason is required"),
    destination: z.string().optional().nullable(),
    transportation_mode: z.string().optional().nullable(),
    overnight_address: z.string().optional().nullable(),
    emergency_contact: z.string().optional().nullable(),
    ticket_attachment_id: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.start_date && data.end_date) {
        return data.end_date >= data.start_date;
      }
      return true;
    },
    {
      message: "End date must be on or after start date",
      path: ["end_date"],
    },
  )
  .refine(
    (data) => {
      if (data.permission_type === "OUT_OF_TOWN") {
        return !!data.destination && data.destination.trim().length > 0;
      }
      return true;
    },
    {
      message: "Destination is required for out of town trips",
      path: ["destination"],
    },
  )
  .refine(
    (data) => {
      if (data.permission_type === "OVERNIGHT") {
        return !!data.overnight_address && data.overnight_address.trim().length > 0;
      }
      return true;
    },
    {
      message: "Overnight address is required",
      path: ["overnight_address"],
    },
  );
