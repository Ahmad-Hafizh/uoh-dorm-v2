export const COLORS = ["#1D4ED8", "#0284C7", "#0891B2", "#4F46E5", "#7C3AED", "#059669", "#D97706"];

export type ActivityRange = "7d" | "30d";
export type ActivityCategory = "all" | "permissions" | "documents" | "complaints" | "forms";

export interface ActivityCounts {
  all: number;
  permissions: number;
  documents: number;
  complaints: number;
  forms: number;
}

export interface ActivityBucket {
  date: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  permissions: number;
  documents: number;
  complaints: number;
  forms: number;
  total: number;
}

export interface ActivityOverview {
  range: ActivityRange;
  totals: ActivityCounts;
  prev_totals: ActivityCounts;
  delta_pct: {
    all: number | null;
    permissions: number | null;
    documents: number | null;
    complaints: number | null;
    forms: number | null;
  };
  today: ActivityCounts;
  buckets: ActivityBucket[];
}

export interface StudentStats {
  total: number;
  active: number;
  on_leave: number;
  inside_sakan: number;
  outside_sakan: number;
}

export interface OverstayPermissionItem {
  id: string;
  user_id: string;
  user_name: string;
  permission_type: string;
  destination: string;
  start_date: string;
  end_date: string;
  days_overdue: number;
  room_number?: string | null;
  phone?: string | null;
  nationality?: string | null;
}

export interface PendingPermissionItem {
  id: string;
  user_name: string;
  room_number?: string | null;
  phone?: string | null;
  permission_type: string;
  destination: string;
  start_date: string;
  end_date?: string;
  created_at: string;
}

export interface PendingDocumentRequestItem {
  id: string;
  user_name: string;
  room_number?: string | null;
  phone?: string | null;
  document_code: string;
  document_name_en: string;
  document_name_ar?: string | null;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface OpenComplaintItem {
  id: string;
  ticket_number: string;
  title: string;
  category_name: string;
  status: string;
  priority: string;
  user_name: string;
  room_number?: string | null;
  phone?: string | null;
  created_at: string;
  updated_at: string;
}

export interface IqomahExpiringItem {
  id: string;
  full_name: string;
  nationality: string;
  room_number?: string | null;
  phone?: string | null;
  iqomah_number: string;
  iqomah_expiry: string;
  days_left: number;
}

export interface DashboardData {
  total_students: number;
  student_stats: StudentStats;
  complaints: { pending: number; in_progress: number; resolved: number };
  documents: { pending: number; in_progress?: number; completed: number };
  permissions_pending: number;
  activity_overview: ActivityOverview;
  overstay_permissions?: OverstayPermissionItem[];
  iqomah_expiring: IqomahExpiringItem[];
  nationalities: { nationality: string; count: number }[];
  recent_permissions_pending: PendingPermissionItem[];
  pending_document_requests: PendingDocumentRequestItem[];
  open_complaints: OpenComplaintItem[];
}
