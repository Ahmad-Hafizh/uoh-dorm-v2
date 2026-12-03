import type { DynamicData } from "../../documents/_lib/types";
export interface AnnouncementFormStatus {
  form_id: string;
  title?: string;
  is_active: boolean;
  is_closed: boolean;
  has_responded: boolean;
  closes_at?: string | null;
  question_count?: number;
}
export interface Announcement {
  id: string;
  title_en: string;
  title_ar: string;
  body_en: string;
  body_ar: string;
  category?: string;
  attachment_file_ids?: string[] | null;
  acknowledged_by?: string[];
  acknowledged_count?: number;
  has_acknowledged?: boolean;
  pinned: boolean;
  author_name: string;
  created_at: string;
  form_id?: string | null;
  form_status?: AnnouncementFormStatus | null;
}
export interface DocumentUpdateItem {
  id: string;
  request_type: string;
  status: string;
  admin_note: string | null;
  result_file_id: string | null;
  dynamic_data: DynamicData | null;
  created_at: string;
  updated_at: string | null;
  is_unread?: boolean;
}
export interface PendingFormItem {
  id: string;
  title: string;
  description: string;
  closes_at: string | null;
  question_count: number;
  use_location: boolean;
}
export interface DashboardData {
  profile: {
    full_name: string;
    nationality: string;
    building: string;
    room_number: string;
    program: string;
    academic_year: string;
    passport_number: string;
    passport_expiry?: string;
    iqomah_number: string;
    iqomah_expiry: string;
    passport_file_id: string | null;
    iqomah_file_id: string | null;
  } | null;
  iqomah_days_left: number | null;
  passport_days_left?: number | null;
  complaints_open: number;
  complaints_total: number;
  documents_open: number;
  documents_completed?: number;
  documents_total: number;
  permissions_total: number;
  active_permissions: {
    id: string;
    status: string;
    permission_type: string;
    destination: string;
    start_date: string;
    end_date: string;
    admin_note: string | null;
  }[];
  recent_announcements: Announcement[];
  document_updates?: DocumentUpdateItem[];
  documents_unread_count?: number;
  pending_forms?: PendingFormItem[];
}
