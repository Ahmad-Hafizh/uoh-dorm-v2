import type { StaffPresetOrCustom, StaffScope } from "@/lib/rbac-shared";

export type StaffRole = "admin" | "staff";
export type StaffAccountRole = StaffRole | "student";
export type StaffRoleFilter = "all" | StaffRole;
export type StaffTab = "staff" | "assistants";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffAccountRole;
  staff_scopes: StaffScope[];
  staff_preset: StaffPresetOrCustom | null;
  staff_title: string | null;
  banned: boolean;
  university_id: string | null;
  room_number: string | null;
  arabic_name: string | null;
  residence_status: string | null;
  created_at: string;
}

export interface EligibleStudent {
  id: string;
  name: string;
  arabicName: string | null;
  universityId: string | null;
  roomNumber: string | null;
  residenceStatus: string | null;
}

export interface StaffFormValues {
  email: string;
  name: string;
  role: StaffRole;
  staffScopes: StaffScope[];
  staffTitle: string;
  currentPassword: string;
  password: string;
}
