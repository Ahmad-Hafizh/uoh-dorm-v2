export type StaffRole = "admin" | "staff";
export type StaffRoleFilter = "all" | StaffRole;

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  created_at: string;
}

export interface StaffFormValues {
  email: string;
  name: string;
  role: StaffRole;
  currentPassword: string;
  password: string;
}
