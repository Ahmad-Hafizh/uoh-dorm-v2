"use client";

import { useSession } from "@/lib/auth-client";
import type { SessionUser } from "@/lib/auth-client";
import { AdminDashboard } from "./_components/AdminDashboard";
import { StudentDashboard } from "./_components/StudentDashboard";

export default function DashboardPage() {
  const { data: session } = useSession();
  const role: string = "ADMIN";
  return role === "STUDENT" ? <StudentDashboard /> : <AdminDashboard />;
}
