"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { StudentsPageState } from "../_lib/useStudentsPage";

/**
 * Create: switch to optionally set a custom initial password (off → the university ID, e.g.
 * S202120; either way the student must change it at first sign-in), with a visibility peek toggle.
 */
export function StudentAccountFields({ state }: { state: StudentsPageState }) {
  const { editing, t, lang, register, setValue, errors } = state;
  const [manualPassword, setManualPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (editing) return null;

  const handleToggleManual = (checked: boolean) => {
    setManualPassword(checked);
    if (!checked) {
      setValue("password", "", { shouldValidate: true });
      setShowPassword(false);
    }
  };

  return (
    <div className="sm:col-span-2 rounded-lg border bg-muted/20 p-3 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <Label htmlFor="manual-password-switch" className="text-xs font-medium cursor-pointer">
            {lang === "ar" ? "تعيين كلمة مرور يدويًا" : "Set custom password manually"}
          </Label>
          <p className="text-[11px] text-muted-foreground">
            {manualPassword
              ? lang === "ar"
                ? "يُطلب من الطالب تغيير كلمة المرور عند أول تسجيل دخول."
                : "The student must change it at first sign-in."
              : lang === "ar"
                ? "سيتم استخدام الرقم الجامعي ككلمة مرور أولية (يجب تغييرها عند أول دخول)."
                : "The university ID will be used as the initial password (must be changed at first sign-in)."}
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
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              {...register("password")}
              placeholder={
                lang === "ar" ? "٨ أحرف على الأقل" : "At least 8 characters"
              }
              className={`pe-9 ${errors.password ? "border-destructive" : ""}`}
              data-testid="student-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? lang === "ar"
                    ? "إخفاء كلمة المرور"
                    : "Hide password"
                  : lang === "ar"
                    ? "إظهار كلمة المرور"
                    : "Show password"
              }
              className="absolute inset-y-0 end-0 flex items-center px-2.5 text-muted-foreground hover:text-foreground transition-colors"
              data-testid="toggle-password-visibility"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-[11px] text-destructive">{errors.password.message}</p>
          )}
        </div>
      )}
    </div>
  );
}
