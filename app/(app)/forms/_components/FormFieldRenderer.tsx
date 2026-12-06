"use client";

import Link from "next/link";
import { Upload } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import type { AnswerValue, FormField } from "@/lib/forms/fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import FileUpload from "@/components/shared/FileUpload";
import { cn } from "@/lib/utils";

const LTR_FIELD_TYPES = new Set(["number", "email", "tel", "date", "time"]);
const TABULAR_FIELD_TYPES = new Set(["number", "tel", "date", "time"]);

export interface FormFieldRendererProps {
  field: FormField;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue) => void;
  idPrefix: string;
  required?: boolean;
  optionalTag?: boolean;
  error?: "required" | "format" | null;
  fileMode: "upload" | "signin_required" | "preview";
}

/**
 * Shared custom question renderer used by the Public Form (/f/[id]),
 * Live Preview (FormPreviewCard), and Manual Entry (ManualEntryDialog).
 */
export function FormFieldRenderer({
  field,
  value,
  onChange,
  idPrefix,
  required = field.required,
  optionalTag = false,
  error = null,
  fileMode,
}: FormFieldRendererProps) {
  const { t } = useI18n();
  const inputId = `${idPrefix}-${field.id}`;
  const strVal = typeof value === "string" ? value : "";
  const validOptions = (field.options ?? []).filter(Boolean);
  const isLtr = LTR_FIELD_TYPES.has(field.type);
  const isTabular = TABULAR_FIELD_TYPES.has(field.type);

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={inputId} className="text-xs font-semibold text-slate-700 leading-snug">
        <span>{field.label.trim() || t("form_field_label_placeholder")}</span>
        {required && <span className="ms-1 text-rose-600">*</span>}
        {!required && optionalTag && (
          <span className="ms-1 font-normal text-slate-500">({t("optional")})</span>
        )}
      </Label>

      {field.type === "textarea" ? (
        <Textarea
          id={inputId}
          required={required}
          rows={3}
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[92px] bg-white"
        />
      ) : field.type === "select" ? (
        <Select value={strVal} onValueChange={(v) => onChange(v)}>
          <SelectTrigger id={inputId} className="bg-white">
            <SelectValue placeholder={t("dropdown_placeholder")} />
          </SelectTrigger>
          <SelectContent>
            {validOptions.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : field.type === "single_choice" ? (
        <RadioGroup
          value={strVal}
          onValueChange={(v) => onChange(v)}
          className="space-y-2.5 rounded-lg border border-input bg-white p-3 shadow-control"
        >
          {validOptions.map((opt, idx) => {
            const optId = `${inputId}-opt-${idx}`;
            return (
              <div key={opt} className="flex items-center gap-2.5">
                <RadioGroupItem value={opt} id={optId} />
                <Label
                  htmlFor={optId}
                  className="cursor-pointer text-sm font-normal text-slate-800"
                >
                  {opt}
                </Label>
              </div>
            );
          })}
        </RadioGroup>
      ) : field.type === "multi_choice" ? (
        <div className="space-y-2.5 rounded-lg border border-input bg-white p-3 shadow-control">
          {validOptions.map((opt, idx) => {
            const arr = Array.isArray(value) ? value : [];
            const checked = arr.includes(opt);
            const optId = `${inputId}-opt-${idx}`;
            return (
              <div key={opt} className="flex items-center gap-2.5">
                <Checkbox
                  id={optId}
                  checked={checked}
                  onCheckedChange={(c) =>
                    onChange(c ? [...arr, opt] : arr.filter((x) => x !== opt))
                  }
                />
                <Label
                  htmlFor={optId}
                  className="cursor-pointer text-sm font-normal text-slate-800"
                >
                  {opt}
                </Label>
              </div>
            );
          })}
        </div>
      ) : field.type === "file" ? (
        fileMode === "upload" ? (
          <div className="rounded-lg border border-input bg-white p-2.5 shadow-control">
            <FileUpload
              kind="form"
              value={strVal || null}
              onChange={(fid) => onChange(fid ?? "")}
            />
          </div>
        ) : fileMode === "signin_required" ? (
          <Alert variant="warning" size="slim" className="space-y-2.5">
            <AlertDescription className="text-xs leading-relaxed">
              {t("form_file_signin_required")}
            </AlertDescription>
            <div>
              <Button asChild size="sm" variant="pillSecondary">
                <Link href="/login">{t("sign_in")}</Link>
              </Button>
            </div>
          </Alert>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <Upload className="h-4 w-4 text-slate-400" />
              <span>{strVal ? t("form_preview_sample_file") : t("upload")}</span>
            </span>
            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              onClick={() => onChange(strVal ? "" : "preview_file_sample")}
            >
              {strVal ? t("remove") : t("form_preview_simulate_upload")}
            </Button>
          </div>
        )
      ) : (
        <Input
          id={inputId}
          type={
            field.type === "number" ||
            field.type === "email" ||
            field.type === "tel" ||
            field.type === "date" ||
            field.type === "time"
              ? field.type
              : "text"
          }
          dir={isLtr ? "ltr" : "auto"}
          required={required}
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          className={cn("bg-white text-start", isTabular && "tabular-nums")}
        />
      )}

      {error && (
        <p className="m-0 text-xs font-medium text-rose-600">
          {error === "required" ? t("form_field_required_err") : t("form_field_format_err")}
        </p>
      )}
    </div>
  );
}
