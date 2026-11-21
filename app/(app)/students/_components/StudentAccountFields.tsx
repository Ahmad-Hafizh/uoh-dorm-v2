"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentAccountFields({ state }: { state: StudentsPageState }) {
  const { editing, t, register, errors } = state;
  return (
    <>
      {!editing && (
        <>
          <div className="space-y-1.5">
            <Label className="text-xs">
              {t("email")} <span className="text-destructive">*</span>
            </Label>
            <Input
              type="email"
              {...register("email")}
              className={errors.email ? "border-destructive" : ""}
              data-testid="student-email"
            />
            {errors.email && <p className="text-[11px] text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">
              {t("password")} <span className="text-destructive">*</span>
            </Label>
            <Input
              type="password"
              {...register("password")}
              className={errors.password ? "border-destructive" : ""}
              data-testid="student-password"
            />
            {errors.password && (
              <p className="text-[11px] text-destructive">{errors.password.message}</p>
            )}
          </div>
        </>
      )}
    </>
  );
}
