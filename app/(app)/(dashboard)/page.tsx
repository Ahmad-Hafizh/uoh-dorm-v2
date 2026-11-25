"use client";

import { useSession } from "@/lib/auth-client";
import type { SessionUser } from "@/lib/auth-client";
import { AdminDashboard } from "./_components/AdminDashboard";
import { StudentDashboard } from "./_components/StudentDashboard";

export default function DashboardPage() {
  const { data: session } = useSession();
  const role = (session?.user as SessionUser | undefined)?.role;
  if (!role) return null;
  return role === "STUDENT" ? <StudentDashboard /> : <AdminDashboard />;
}
