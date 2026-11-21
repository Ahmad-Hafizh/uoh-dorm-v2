"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StudentsPageState } from "../_lib/useStudentsPage";

/**
 * Create: optional initial password (empty → the university ID, e.g. S202120; the student must
 * change it at first sign-in). Edit: optional email (used for email features such as password
 * reset).
 */
export function StudentAccountFields({ state }: { state: StudentsPageState }) {
  const { editing, t, lang, register, errors } = state;
  if (editing) {
    return (
      <div className="sm:col-span-2 space-y-1.5">
        <Label className="text-xs">{t("email")}</Label>
        <Input
          type="email"
          {...register("email")}
          className={errors.email ? "border-destructive" : ""}
          data-testid="student-email"
        />
        {errors.email && <p className="text-[11px] text-destructive">{errors.email.message}</p>}
      </div>
    );
  }
  return (
    <div className="sm:col-span-2 space-y-1.5">
      <Label className="text-xs">{t("password")}</Label>
      <Input
        type="password"
        autoComplete="new-password"
        {...register("password")}
        placeholder={
          lang === "ar"
            ? "اتركه فارغًا لاستخدام الرقم الجامعي"
            : "Leave empty to use the university ID"
        }
        className={errors.password ? "border-destructive" : ""}
        data-testid="student-password"
      />
      <p className="text-[11px] text-muted-foreground">
        {lang === "ar"
          ? "يُطلب من الطالب تغيير كلمة المرور عند أول تسجيل دخول."
          : "The student must change it at first sign-in."}
      </p>
      {errors.password && (
        <p className="text-[11px] text-destructive">{errors.password.message}</p>
      )}
    </div>
  );
}
