"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Eye, MapPin, Users } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import {
  cleanSubmission,
  type AnswerValue,
  type FieldProblem,
  type FormField,
} from "@/lib/forms/fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormFieldRenderer } from "./FormFieldRenderer";

export function FormPreviewCard({
  title,
  description,
  fields,
  useLocation,
  radius,
  maxResponses,
}: {
  title: string;
  description: string;
  fields: FormField[];
  useLocation: boolean;
  radius: number;
  maxResponses: number | null;
}) {
  const { t } = useI18n();
  const [universityId, setUniversityId] = useState("S20240001");
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(null);

  const setAnswer = (fid: string, val: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [fid]: val }));
    if (fieldProblem?.field === fid) setFieldProblem(null);
  };

  function handlePreviewSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldProblem(null);
    const cleaned = cleanSubmission(fields, { universityId, answers });
    if ("field" in cleaned) {
      setFieldProblem(cleaned);
      return;
    }
    toast.success(t("form_preview_submit_toast"));
  }

  return (
    <div className="mx-auto max-w-[560px] space-y-4" data-testid="form-live-preview">
      <Alert size="slim" className="border-blue-200 bg-blue-50/80 text-blue-900 [&>svg]:text-blue-600">
        <Eye className="h-4 w-4" />
        <AlertDescription className="text-xs font-medium">{t("form_preview_notice")}</AlertDescription>
      </Alert>

      <Card className="space-y-5 rounded-card border-border bg-white p-5 sm:p-6 shadow-card">
        <div className="space-y-1.5">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            {title.trim() || t("form_title")}
          </h2>
          {description.trim() && (
            <p className="text-sm leading-relaxed text-slate-500 whitespace-pre-wrap">
              {description}
            </p>
          )}
          {(useLocation || maxResponses !== null) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {useLocation && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                  <MapPin className="h-3 w-3" />
                  <span>{t("form_location_check")}</span>
                  <span dir="ltr" className="tabular-nums">
                    ({radius} {t("form_meter_unit")})
                  </span>
                </span>
              )}
              {maxResponses !== null && (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                  <Users className="h-3 w-3" />
                  <span>
                    {t("form_max_responses")}:{" "}
                    <span dir="ltr" className="tabular-nums">
                      {maxResponses}
                    </span>
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handlePreviewSubmit} className="space-y-4">
          {/* University ID (built-in) */}
          <div className="grid gap-1.5">
            <Label htmlFor="preview-uid" className="text-xs font-semibold text-slate-700">
              {t("university_id")} <span className="text-rose-600">*</span>
            </Label>
            <Input
              id="preview-uid"
              dir="ltr"
              value={universityId}
              onChange={(e) => {
                setUniversityId(e.target.value);
                if (fieldProblem?.field === "universityId") setFieldProblem(null);
              }}
              placeholder={t("form_university_id_placeholder")}
              className="bg-white text-start font-mono tabular-nums"
            />
            {fieldProblem?.field === "universityId" && (
              <p className="m-0 text-xs font-medium text-rose-600">
                {fieldProblem.problem === "required"
                  ? t("form_field_required_err")
                  : t("form_field_format_err")}
              </p>
            )}
          </div>

          {/* Custom fields */}
          {fields.map((f) => (
            <FormFieldRenderer
              key={f.id}
              field={f}
              value={answers[f.id]}
              onChange={(val) => setAnswer(f.id, val)}
              idPrefix="preview"
              error={fieldProblem?.field === f.id ? fieldProblem.problem : null}
              fileMode="preview"
            />
          ))}

          <Button type="submit" variant="pillPrimary" className="min-h-11 w-full text-sm">
            {t("submit")}
          </Button>
        </form>
      </Card>
    </div>
  );
}
