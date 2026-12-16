"use client";

import * as React from "react";
import {
  ArrowLeftRight,
  BookOpen,
  Building2,
  CalendarOff,
  Check,
  ChevronsUpDown,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/context/I18nContext";
import {
  SAUDI_PUBLIC_UNIVERSITIES,
  toCatalogServiceCode,
  UOH_STUDY_PROGRAMS,
} from "@/lib/documents/service-registry";
import type { DocumentsContextProgram } from "../_lib/types";

export interface RequestAcademicFieldsProps {
  requestType: string;
  semester: "FIRST" | "SECOND" | "BOTH";
  reason: string;
  targetUniversity: string;
  targetUniversityOther: string;
  currentMajor: string;
  targetMajor: string;
  hasAssignedProgram: boolean;
  programs: DocumentsContextProgram[];
  onSemesterChange: (val: "FIRST" | "SECOND" | "BOTH") => void;
  onReasonChange: (val: string) => void;
  onTargetUniversityChange: (val: string) => void;
  onTargetUniversityOtherChange: (val: string) => void;
  onCurrentMajorChange: (val: string) => void;
  onTargetMajorChange: (val: string) => void;
  idPrefix: string;
}

export function RequestAcademicFields({
  requestType,
  semester,
  reason,
  targetUniversity,
  targetUniversityOther,
  currentMajor,
  targetMajor,
  hasAssignedProgram,
  programs,
  onSemesterChange,
  onReasonChange,
  onTargetUniversityChange,
  onTargetUniversityOtherChange,
  onCurrentMajorChange,
  onTargetMajorChange,
  idPrefix,
}: RequestAcademicFieldsProps) {
  const { t, lang } = useI18n();
  const [uniPopoverOpen, setUniPopoverOpen] = React.useState(false);

  const availableTargetPrograms = React.useMemo(() => {
    const curr = currentMajor.trim().toLowerCase();
    const dbFiltered = programs.filter((p) => {
      const labelEn = p.nameEn.trim().toLowerCase();
      const labelAr = (p.nameAr || "").trim().toLowerCase();
      return labelEn !== curr && (!labelAr || labelAr !== curr);
    });
    if (dbFiltered.length > 0) return dbFiltered;
    return UOH_STUDY_PROGRAMS.filter((p) => {
      const labelEn = p.nameEn.trim().toLowerCase();
      const labelAr = p.nameAr.trim().toLowerCase();
      return labelEn !== curr && labelAr !== curr;
    }).map((p) => ({
      id: p.code,
      nameEn: p.nameEn,
      nameAr: p.nameAr,
    }));
  }, [programs, currentMajor]);

  const canonical = toCatalogServiceCode(requestType);
  if (
    canonical !== "SEMESTER_DEFERRAL" &&
    canonical !== "SEMESTER_WITHDRAWAL" &&
    canonical !== "EXTERNAL_UNIVERSITY_TRANSFER" &&
    canonical !== "INTERNAL_MAJOR_TRANSFER"
  ) {
    return null;
  }

  const selectedUniversity = SAUDI_PUBLIC_UNIVERSITIES.find((u) => u.code === targetUniversity);

  return (
    <div
      className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      data-testid={`${idPrefix}-academic-section`}
    >
      {(canonical === "SEMESTER_DEFERRAL" || canonical === "SEMESTER_WITHDRAWAL") && (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <CalendarOff className="h-4 w-4" />
            <span>
              {t(canonical === "SEMESTER_DEFERRAL" ? "semester_deferral" : "semester_withdrawal")}
            </span>
          </div>

          <Alert
            variant={canonical === "SEMESTER_WITHDRAWAL" ? "warning" : "default"}
            size="slim"
            className={
              canonical === "SEMESTER_WITHDRAWAL"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-blue-200 bg-blue-50/70 text-blue-950"
            }
          >
            <Info className="h-4 w-4" />
            <AlertDescription className="type-meta leading-relaxed">
              {t(
                canonical === "SEMESTER_DEFERRAL"
                  ? "doc_semester_deferral_notice"
                  : "doc_semester_withdrawal_notice",
              )}
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label>
              {t("doc_semester_label")} <span className="text-rose-500">*</span>
            </Label>
            <RadioGroup
              value={semester}
              onValueChange={(v) => onSemesterChange(v as "FIRST" | "SECOND" | "BOTH")}
              className="flex flex-wrap gap-3 pt-1"
              data-testid={`${idPrefix}-semester-radio`}
            >
              {(["FIRST", "SECOND", "BOTH"] as const).map((opt) => (
                <label
                  key={opt}
                  htmlFor={`${idPrefix}-sem-${opt}`}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer hover:border-primary/40"
                >
                  <RadioGroupItem value={opt} id={`${idPrefix}-sem-${opt}`} />
                  <span className="type-body text-slate-800">
                    {opt === "FIRST"
                      ? t("doc_semester_first")
                      : opt === "SECOND"
                        ? t("doc_semester_second")
                        : t("doc_semester_both")}
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-academic-reason`}>
              {t("doc_academic_reason")} <span className="text-rose-500">*</span>
            </Label>
            <Textarea
              id={`${idPrefix}-academic-reason`}
              rows={3}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder={t("doc_academic_reason_placeholder")}
              data-testid={`${idPrefix}-academic-reason-input`}
            />
            {reason.trim().length > 0 && reason.trim().length < 5 && (
              <p className="type-meta text-rose-600">{t("doc_reason_min_length")}</p>
            )}
          </div>
        </>
      )}

      {canonical === "EXTERNAL_UNIVERSITY_TRANSFER" && (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <Building2 className="h-4 w-4" />
            <span>{t("external_university_transfer")}</span>
          </div>

          <div className="space-y-1.5">
            <Label>
              {t("doc_target_university")} <span className="text-rose-500">*</span>
            </Label>
            <Popover open={uniPopoverOpen} onOpenChange={setUniPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  shape="rounded"
                  role="combobox"
                  aria-expanded={uniPopoverOpen}
                  className={cn(
                    "w-full justify-between text-start font-normal min-h-10 sm:h-9 px-3 text-base sm:text-sm",
                    !selectedUniversity && "text-muted-foreground",
                  )}
                  data-testid={`${idPrefix}-university-combobox-trigger`}
                >
                  <span className="truncate">
                    {selectedUniversity
                      ? lang === "ar"
                        ? selectedUniversity.nameAr
                        : selectedUniversity.nameEn
                      : t("doc_select_university")}
                  </span>
                  <ChevronsUpDown className="ms-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[calc(100vw-3rem)] max-w-[440px] p-0" align="start">
                <Command>
                  <CommandInput placeholder={t("doc_search_university")} />
                  <CommandList>
                    <CommandEmpty>{t("no_data")}</CommandEmpty>
                    <CommandGroup>
                      {SAUDI_PUBLIC_UNIVERSITIES.map((uni) => (
                        <CommandItem
                          key={uni.code}
                          value={`${uni.code} ${uni.nameEn} ${uni.nameAr}`}
                          onSelect={() => {
                            onTargetUniversityChange(uni.code);
                            if (uni.code !== "OTHER") {
                              onTargetUniversityOtherChange("");
                            }
                            setUniPopoverOpen(false);
                          }}
                          className="flex items-center justify-between gap-2 cursor-pointer py-2 px-3"
                        >
                          <div className="min-w-0">
                            <div className="type-body font-medium text-slate-900 truncate">
                              {lang === "ar" ? uni.nameAr : uni.nameEn}
                            </div>
                            <div className="type-meta text-slate-500 truncate">
                              {lang === "ar" ? uni.nameEn : uni.nameAr}
                            </div>
                          </div>
                          <Check
                            className={cn(
                              "h-4 w-4 shrink-0 text-primary",
                              targetUniversity === uni.code ? "opacity-100" : "opacity-0",
                            )}
                          />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {targetUniversity === "OTHER" && (
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-target-uni-other`}>
                {t("doc_target_university_other")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                id={`${idPrefix}-target-uni-other`}
                value={targetUniversityOther}
                onChange={(e) => onTargetUniversityOtherChange(e.target.value)}
                placeholder={t("doc_target_university_other_placeholder")}
                data-testid={`${idPrefix}-target-uni-other-input`}
              />
            </div>
          )}
        </>
      )}

      {canonical === "INTERNAL_MAJOR_TRANSFER" && (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <ArrowLeftRight className="h-4 w-4 rtl-flip" />
            <span>{t("internal_major_transfer")}</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-current-major`}>
              {t("doc_current_major")} <span className="text-rose-500">*</span>
            </Label>
            <Input
              id={`${idPrefix}-current-major`}
              value={currentMajor}
              onChange={(e) => onCurrentMajorChange(e.target.value)}
              disabled={hasAssignedProgram}
              readOnly={hasAssignedProgram}
              className={hasAssignedProgram ? "bg-slate-100 cursor-not-allowed text-slate-700" : ""}
              data-testid={`${idPrefix}-current-major-input`}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-slate-500" />
              <span>{t("doc_target_major")}</span>
              <span className="text-rose-500">*</span>
            </Label>
            {availableTargetPrograms.length > 0 ? (
              <Select value={targetMajor} onValueChange={onTargetMajorChange}>
                <SelectTrigger data-testid={`${idPrefix}-target-major-select`}>
                  <SelectValue placeholder={t("doc_select_target_major")} />
                </SelectTrigger>
                <SelectContent>
                  {availableTargetPrograms.map((p) => {
                    const label = lang === "ar" ? p.nameAr || p.nameEn : p.nameEn;
                    return (
                      <SelectItem key={p.id} value={label}>
                        {label}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={targetMajor}
                onChange={(e) => onTargetMajorChange(e.target.value)}
                placeholder={t("doc_select_target_major")}
                data-testid={`${idPrefix}-target-major-input`}
              />
            )}
            {currentMajor.trim() &&
              targetMajor.trim() &&
              currentMajor.trim().toLowerCase() === targetMajor.trim().toLowerCase() && (
                <p className="type-meta text-rose-600">{t("doc_major_must_differ")}</p>
              )}
          </div>
        </>
      )}
    </div>
  );
}
