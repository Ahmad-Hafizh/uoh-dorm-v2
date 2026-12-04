"use client";

import { Controller } from "react-hook-form";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function ProgramSelectField({ state }: { state: StudentsPageState }) {
  const { control, lang, t, getProgramDisplay, programs, errors } = state;
  return (
    <Controller
      control={control}
      name="programStudy"
      render={({ field }) => (
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">
            {lang === "ar" ? "البرنامج الأكاديمي" : t("program")}
          </Label>
          <Select value={field.value || ""} onValueChange={field.onChange}>
            <SelectTrigger className="w-full text-xs bg-white" data-testid="program-select">
              <SelectValue placeholder={t("select_program")}>
                {field.value ? getProgramDisplay(field.value) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {programs.map((p) => {
                const primary = lang === "ar" ? p.nameAr || p.nameEn : p.nameEn;
                const secondary = lang === "ar" ? p.nameEn : p.nameAr;
                return (
                  <SelectItem key={p.id} value={p.nameEn}>
                    <span>{primary}</span>
                    {secondary && secondary !== primary && (
                      <span className="text-muted-foreground text-[11px] ms-1.5 opacity-70">
                        ({secondary})
                      </span>
                    )}
                  </SelectItem>
                );
              })}
              {field.value &&
                !programs.some((p) => p.nameEn === field.value || p.nameAr === field.value) && (
                  <SelectItem value={field.value}>{field.value}</SelectItem>
                )}
            </SelectContent>
          </Select>
          {errors.programStudy && (
            <p className="text-[11px] text-destructive">{errors.programStudy.message}</p>
          )}
        </div>
      )}
    />
  );
}
