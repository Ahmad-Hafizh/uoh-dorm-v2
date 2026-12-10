"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResidencyTypeBadge } from "./ResidencyTypeBadge";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentFormRow({ state }: { state: StudentsPageState }) {
  const { t, register, setValue, errors, watchedResidencyNumber } = state;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="type-label font-medium text-slate-700">
          {t("students_identity_number")}
          <span className="text-destructive ms-0.5">*</span>
        </Label>
      </div>
      <Input
        dir="ltr"
        {...register("residency_number", {
          onChange: (e) => {
            const val = e.target.value;
            if (val.startsWith("2")) {
              setValue("residency_type", "IQOMAH");
            } else if (val.startsWith("3") || val.startsWith("4")) {
              setValue("residency_type", "STUDENT_VISA");
            }
          },
        })}
        placeholder={t("students_identity_number_placeholder")}
        inputMode="numeric"
        className={`bg-white text-start tabular-nums ${errors.residency_number ? "border-destructive" : ""}`}
        data-testid="residency-number-input"
      />
      <ResidencyTypeBadge number={watchedResidencyNumber} />
      {errors.residency_number && (
        <p className="type-meta text-destructive mt-1">{errors.residency_number.message}</p>
      )}
    </div>
  );
}
