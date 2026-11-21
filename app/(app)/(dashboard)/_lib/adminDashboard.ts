export const COLORS = ["#1D4ED8", "#0284C7", "#0891B2", "#4F46E5", "#7C3AED", "#059669", "#D97706"];
export interface DashboardData {
  total_students: number;
  complaints: { pending: number; in_progress: number; resolved: number };
  documents: { pending: number; completed: number };
  permissions_pending: number;
  overstay_permissions?: {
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
  }[];
  iqomah_expiring: {
    id: string;
    full_name: string;
    nationality: string;
    iqomah_number: string;
    iqomah_expiry: string;
    days_left: number;
  }[];
  nationalities: { nationality: string; count: number }[];
  recent_permissions_pending: {
    id: string;
    user_name: string;
    permission_type: string;
    destination: string;
    start_date: string;
    created_at: string;
  }[];
}
