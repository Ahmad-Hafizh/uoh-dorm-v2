"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResidencyTypeBadge } from "./ResidencyTypeBadge";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentFormRow({ state }: { state: StudentsPageState }) {
  const { lang, register, setValue, errors, watchedResidencyNumber } = state;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs">
          {lang === "ar" ? "رقم الهوية (إقامة / زائر)" : "Identity Number (Iqomah / Visitor)"}
          <span className="text-destructive ms-0.5">*</span>
        </Label>
      </div>
      <Input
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
        placeholder={
          lang === "ar" ? "مثال: 2553322559 أو 4344396017" : "e.g. 2553322559 or 4344396017"
        }
        inputMode="numeric"
        className={errors.residency_number ? "border-destructive" : ""}
        data-testid="residency-number-input"
      />
      <ResidencyTypeBadge number={watchedResidencyNumber} />
      {errors.residency_number && (
        <p className="text-[11px] text-destructive mt-1">{errors.residency_number.message}</p>
      )}
    </div>
  );
}
