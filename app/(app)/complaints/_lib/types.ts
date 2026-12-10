export type ComplaintStatus = "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "REJECTED";
export type ComplaintPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export interface ComplaintCategory {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
}
export interface ComplaintMessage {
  id: string;
  complaint_id: string;
  sender_id: string | null;
  sender_name: string | null;
  sender_role: string | null;
  message: string;
  attachments?: string[] | null;
  is_internal_note: boolean;
  created_at: string;
}
export interface Complaint {
  id: string;
  ticket_number: string;
  title: string;
  description: string;
  location_details?: string | null;
  attachments?: string[] | null;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  category_id: string;
  category_name?: string;
  student_id: string;
  student_name: string;
  student_room?: string | null;
  student_email?: string;
  assigned_to_id?: string | null;
  assigned_to_name?: string | null;
  created_at: string;
  updated_at?: string | null;
  messages_count?: number;
  messages?: ComplaintMessage[];
}
export interface StaffUser {
  id: string;
  name: string;
  email?: string;
  role: string;
}
