"use client";

import { Controller } from "react-hook-form";
import { Label } from "@/components/ui/label";
import FileUpload from "@/components/shared/FileUpload";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentFileFields({ state }: { state: StudentsPageState }) {
  const { control, t, lang } = state;
  return (
    <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2 pt-2 border-t border-slate-100">
      <Controller
        control={control}
        name="passport_file_id"
        render={({ field }) => (
          <div className="space-y-1.5">
            <Label className="text-xs">{t("passport_file")}</Label>
            <FileUpload
              kind="passport"
              value={field.value ?? null}
              onChange={field.onChange}
              label={t("upload")}
            />
          </div>
        )}
      />

      <Controller
        control={control}
        name="residency_file_id"
        render={({ field }) => (
          <div className="space-y-1.5">
            <Label className="text-xs">
              {lang === "ar" ? "صورة الهوية (إقامة / زائر)" : "Identity Document Scan"}
            </Label>
            <FileUpload
              kind="iqomah"
              value={field.value ?? null}
              onChange={field.onChange}
              label={t("upload")}
            />
          </div>
        )}
      />
    </div>
  );
}
