"use client";

import { useI18nOptional } from "@/context/I18nContext";
import { cn } from "@/lib/utils";

export type StatusTone = "success" | "warning" | "destructive" | "info" | "neutral";

interface StatusConfig {
  tone: StatusTone;
  i18nKey: string;
  fallback: string;
}

const STATUS_MAP: Record<string, StatusConfig> = {
  pending: { tone: "warning", i18nKey: "pending", fallback: "Pending" },
  in_review: { tone: "warning", i18nKey: "status_in_review", fallback: "In review" },
  in_progress: { tone: "info", i18nKey: "in_progress", fallback: "In progress" },
  assigned: { tone: "info", i18nKey: "status_assigned", fallback: "Assigned" },
  open: { tone: "info", i18nKey: "status_open", fallback: "Open" },
  scheduled: { tone: "info", i18nKey: "form_scheduled", fallback: "Scheduled" },
  approved: { tone: "success", i18nKey: "approved", fallback: "Approved" },
  completed: { tone: "success", i18nKey: "completed", fallback: "Completed" },
  resolved: { tone: "success", i18nKey: "resolved", fallback: "Resolved" },
  active: { tone: "success", i18nKey: "active", fallback: "Active" },
  published: { tone: "success", i18nKey: "form_published", fallback: "Published" },
  inside_sakan: { tone: "success", i18nKey: "inside_sakan", fallback: "Inside dormitory" },
  rejected: { tone: "destructive", i18nKey: "rejected", fallback: "Rejected" },
  expired: { tone: "destructive", i18nKey: "expired", fallback: "Expired" },
  overdue: { tone: "destructive", i18nKey: "dash_overdue", fallback: "Overdue" },
  overstay: { tone: "destructive", i18nKey: "overstay_badge", fallback: "Overstay" },
  urgent: { tone: "destructive", i18nKey: "priority_urgent", fallback: "Urgent" },
  high: { tone: "destructive", i18nKey: "priority_high", fallback: "High" },
  medium: { tone: "warning", i18nKey: "priority_medium", fallback: "Medium" },
  low: { tone: "neutral", i18nKey: "priority_low", fallback: "Low" },
  cancelled: { tone: "neutral", i18nKey: "cancelled", fallback: "Cancelled" },
  canceled: { tone: "neutral", i18nKey: "cancelled", fallback: "Cancelled" },
  closed: { tone: "neutral", i18nKey: "form_closed", fallback: "Closed" },
  draft: { tone: "neutral", i18nKey: "form_draft", fallback: "Draft" },
  on_leave: { tone: "warning", i18nKey: "status_on_leave", fallback: "On leave" },
  outside_sakan: { tone: "neutral", i18nKey: "outside_sakan", fallback: "Outside dormitory" },
  admin: { tone: "info", i18nKey: "admin", fallback: "Admin" },
  staff: { tone: "neutral", i18nKey: "staff", fallback: "Staff" },
  student: { tone: "neutral", i18nKey: "students_role", fallback: "Student" },
  iqomah: { tone: "info", i18nKey: "residency_iqomah", fallback: "Iqomah" },
  student_visa: { tone: "warning", i18nKey: "residency_student_visa", fallback: "Student Visa" },
};

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  destructive: "border-rose-200 bg-rose-50 text-rose-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
};

const DOT_CLASSES: Record<StatusTone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  destructive: "bg-rose-500",
  info: "bg-sky-500",
  neutral: "bg-slate-400",
};

function formatStatusFallback(status?: string): string {
  if (!status) return "";
  return status
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export interface StatusBadgeProps {
  status?: string;
  tone?: StatusTone;
  label?: string;
  dot?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  tone,
  label,
  dot = false,
  className,
}: StatusBadgeProps) {
  const i18n = useI18nOptional();
  const normalized = status?.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const mapped = normalized ? STATUS_MAP[normalized] : undefined;

  const resolvedTone: StatusTone = tone ?? mapped?.tone ?? "neutral";
  const resolvedLabel =
    label ?? (mapped ? (i18n?.t(mapped.i18nKey) ?? mapped.fallback) : formatStatusFallback(status));

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap",
        TONE_CLASSES[resolvedTone],
        className,
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT_CLASSES[resolvedTone])}
        />
      )}
      {resolvedLabel}
    </span>
  );
}
