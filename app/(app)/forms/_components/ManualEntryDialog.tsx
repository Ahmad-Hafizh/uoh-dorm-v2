"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import type { AnswerValue, FormField } from "@/lib/forms/fields";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { FormFieldRenderer } from "./FormFieldRenderer";

export function ManualEntryDialog({
  open,
  onOpenChange,
  formId,
  fields,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formId: string;
  fields: FormField[];
  onAdded: () => void;
}) {
  const { t } = useI18n();
  const [universityId, setUniversityId] = useState("");
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [saving, setSaving] = useState(false);

  const setA = (fid: string, val: AnswerValue) => setAnswers((prev) => ({ ...prev, [fid]: val }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/forms/${encodeURIComponent(formId)}/responses/manual`, {
        universityId,
        answers,
      });
      toast.success(t("form_manual_added"));
      setUniversityId("");
      setAnswers({});
      onOpenChange(false);
      onAdded();
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-card">
        <DialogHeader className="pe-8">
          <DialogTitle className="text-slate-900">{t("form_manual_entry")}</DialogTitle>
          <DialogDescription>{t("form_manual_entry_desc")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="manual-uid" className="text-xs font-semibold text-slate-700">
              {t("university_id")} <span className="text-rose-600">*</span>
            </Label>
            <Input
              id="manual-uid"
              dir="ltr"
              required
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              placeholder={t("form_university_id_placeholder")}
              className="bg-white text-start font-mono tabular-nums"
            />
          </div>

          {fields.map((f) => (
            <FormFieldRenderer
              key={f.id}
              field={f}
              value={answers[f.id]}
              onChange={(val) => setA(f.id, val)}
              idPrefix="manual"
              required={false}
              optionalTag
              fileMode="upload"
            />
          ))}

          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={saving}
              className="w-full sm:w-auto gap-1.5"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t("save")}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
