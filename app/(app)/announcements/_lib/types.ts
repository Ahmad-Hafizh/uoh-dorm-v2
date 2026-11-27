export type CategoryType = "GENERAL" | "URGENT" | "TRANSPORT" | "IMMIGRATION" | "EVENT";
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
  category: CategoryType | string;
  attachment_file_ids?: string[] | null;
  acknowledged_by?: string[];
  acknowledged_count?: number;
  has_acknowledged?: boolean;
  has_seen?: boolean;
  pinned: boolean;
  created_at: string;
  author_name: string;
  form_id?: string | null;
  form_status?: AnnouncementFormStatus | null;
}
export interface NewAnnouncementForm {
  title_en: string;
  title_ar: string;
  body_en: string;
  body_ar: string;
  category: CategoryType;
  attachment_file_ids: string[];
  pinned: boolean;
}
