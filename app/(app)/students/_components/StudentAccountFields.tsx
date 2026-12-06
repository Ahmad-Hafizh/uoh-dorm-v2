"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Switch } from "@/components/ui/switch";
import { StudentsPageState } from "../_lib/useStudentsPage";

/**
 * Create mode: optional toggle to set a custom initial password (off -> university ID,
 * e.g. S202120; either way the student must change it at first sign-in).
 */
export function StudentAccountFields({ state }: { state: StudentsPageState }) {
  const { editing, t, register, setValue, errors } = state;
  const [manualPassword, setManualPassword] = useState(false);

  if (editing) return null;

  const handleToggleManual = (checked: boolean) => {
    setManualPassword(checked);
    if (!checked) {
      setValue("password", "", { shouldValidate: true });
    }
  };

  return (
    <div className="sm:col-span-2 rounded-2xl border border-border-subtle bg-slate-50/70 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <Label htmlFor="manual-password-switch" className="text-xs font-medium cursor-pointer">
            {t("students_manual_password_label")}
          </Label>
          <p className="text-[11px] text-slate-500">
            {manualPassword
              ? t("students_manual_password_on_desc")
              : t("students_manual_password_off_desc")}
          </p>
        </div>
        <Switch
          id="manual-password-switch"
          checked={manualPassword}
          onCheckedChange={handleToggleManual}
          data-testid="manual-password-switch"
        />
      </div>

      {manualPassword && (
        <div className="space-y-1.5">
          <Label className="text-xs">{t("password")}</Label>
          <PasswordInput
            dir="ltr"
            autoComplete="new-password"
            {...register("password")}
            placeholder={t("password_min_length")}
            className={`text-start bg-white ${errors.password ? "border-destructive" : ""}`}
            data-testid="student-password"
          />
          {errors.password && (
            <p className="text-[11px] text-destructive">{errors.password.message}</p>
          )}
        </div>
      )}
    </div>
  );
}
