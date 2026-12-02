export interface SystemSettingData {
  id?: string;
  is_ticket_window_open?: boolean;
  print_letterhead_url?: string | null;
  print_logo_url?: string | null;
  print_header_title_ar?: string | null;
  print_header_subtitle_ar?: string | null;
  print_header_title_en?: string | null;
  print_header_subtitle_en?: string | null;
  print_layout_style?: "standard" | "custom_image" | string;
  print_signature_name?: string | null;
  print_footer_text?: string | null;
  updated_at?: string;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingData = {
  print_letterhead_url: null,
  print_logo_url: null,
  print_header_title_ar: "المملكة العربية السعودية",
  print_header_subtitle_ar:
    "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي",
  print_header_title_en: "Kingdom of Saudi Arabia",
  print_header_subtitle_en:
    "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin",
  print_layout_style: "standard",
  print_signature_name: "د. فهد الشمري (مشرف الإسكان)",
  print_footer_text: null,
};
