import { z } from "zod";
import { PERMISSION_TYPES, PERMISSION_STATUSES, permissionFormSchema } from "./constants";

export type PermissionType = (typeof PERMISSION_TYPES)[number];
export type PermissionStatus = (typeof PERMISSION_STATUSES)[number];
export interface Permission {
  id: string;
  user_id: string;
  user_name: string;
  room_number?: string | null;
  phone?: string | null;
  permission_type: string;
  destination?: string | null;
  transportation_mode?: string | null;
  overnight_address?: string | null;
  emergency_contact?: string | null;
  ticket_attachment_id?: string | null;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  admin_note: string;
  require_geofence?: boolean;
  created_at: string;
  updated_at?: string | null;
}
export interface GeofenceSettings {
  enabled: boolean;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
}
export interface PermissionSettings {
  default_approval_note: string;
}
export type PermissionFormData = z.infer<typeof permissionFormSchema>;
