"use client";

import { cn } from "@/lib/utils";
import { StaffAccountRole } from "../_lib/types";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = Array.from(parts[0])[0] ?? "";
  const last = Array.from(parts[parts.length - 1])[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

export function StaffAvatar({
  name,
  role,
  size = "md",
  className,
}: {
  name: string;
  role: StaffAccountRole;
  size?: "md" | "lg";
  className?: string;
}) {
  const isAdmin = role === "admin";
  const isStudent = role === "student";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full border font-bold tracking-tight select-none",
        size === "lg" ? "h-10 w-10 text-sm" : "h-9 w-9 text-xs",
        isAdmin
          ? "border-blue-200/80 bg-blue-50 text-primary"
          : isStudent
            ? "border-teal-200/80 bg-teal-50 text-teal-700"
            : "border-slate-200/90 bg-slate-100 text-slate-700",
        className,
      )}
    >
      {getInitials(name)}
    </div>
  );
}
