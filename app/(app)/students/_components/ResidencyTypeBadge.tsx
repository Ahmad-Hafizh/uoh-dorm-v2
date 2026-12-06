"use client";

import { useI18n } from "@/context/I18nContext";
import { StatusBadge } from "@/components/shared/StatusBadge";

/** Pill badge indicator for residency type inferred from the identity number prefix. */
export function ResidencyTypeBadge({ number }: { number?: string }) {
  const { t } = useI18n();
  if (!number) return null;

  if (number.startsWith("2")) {
    return (
      <span className="mt-1 inline-block" data-testid="badge-iqomah">
        <StatusBadge tone="info" label={t("students_residency_badge_iqomah")} />
      </span>
    );
  }

  if (number.startsWith("3") || number.startsWith("4")) {
    return (
      <span className="mt-1 inline-block" data-testid="badge-student-visa">
        <StatusBadge tone="success" label={t("students_residency_badge_visa")} />
      </span>
    );
  }

  return null;
}
