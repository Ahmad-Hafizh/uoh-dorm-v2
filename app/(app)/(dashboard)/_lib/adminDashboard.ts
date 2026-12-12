export type ActivityRange = "1d" | "7d" | "30d" | "1y";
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
  label?: string;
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
  user_id?: string;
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
  user_id?: string;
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
  user_id?: string;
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

export interface TaskProgress {
  solved: number;
  in_progress: number;
  pending: number;
  total: number;
  solved_pct: number;
}

export interface AdminScheduleSummary {
  activeTerm: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
  } | null;
  totalStudents: number;
  submittedCount: number;
  missingCount: number;
  compliancePercent: number;
  todayDayOfWeek: string;
  todayActiveBusRiders: number;
  todayPeakReturnWave: {
    label: string;
    riderCount: number;
    busesNeeded: number;
    status: "OK" | "NEAR_FULL" | "OVER_CAPACITY";
  } | null;
  todayCampusOverrides?: Array<{
    id: string;
    termId: string;
    date: string;
    type: "SUSPENDED" | "ONLINE_ONLY";
    building: string | null;
    titleEn: string;
    titleAr: string;
    notes: string | null;
  }>;
}

export interface DashboardData {
  allowed_modules?: string[];
  total_students: number | null;
  student_stats: StudentStats | null;
  complaints: { pending: number; in_progress: number; resolved: number } | null;
  documents: { pending: number; in_progress?: number; completed: number } | null;
  permissions_pending: number | null;
  activity_overview: ActivityOverview;
  task_progress?: TaskProgress;
  overstay_permissions?: OverstayPermissionItem[];
  iqomah_expiring: IqomahExpiringItem[];
  recent_permissions_pending: PendingPermissionItem[];
  pending_document_requests: PendingDocumentRequestItem[];
  open_complaints: OpenComplaintItem[];
  schedule_summary?: AdminScheduleSummary | null;
}
