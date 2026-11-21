"use client";

import { Badge } from "@/components/ui/badge";

/** Badge component for residency type inline indicator */
export function ResidencyTypeBadge({ number }: { number?: string }) {
  if (!number) return null;
  if (number.startsWith("2")) {
    return (
      <Badge
        variant="outline"
        className="border-blue-400 bg-blue-50 text-blue-700 font-medium text-xs mt-1 inline-flex items-center gap-1"
        data-testid="badge-iqomah"
      >
        Hawiyyah Muqim (Iqomah)
      </Badge>
    );
  }
  if (number.startsWith("3") || number.startsWith("4")) {
    return (
      <Badge
        variant="outline"
        className="border-emerald-400 bg-emerald-50 text-emerald-700 font-medium text-xs mt-1 inline-flex items-center gap-1"
        data-testid="badge-student-visa"
      >
        Visa Ta&apos;limiyyah (Zair)
      </Badge>
    );
  }
  return null;
}
