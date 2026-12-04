"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import type { AnswerValue, FormField } from "@/lib/forms/fields";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";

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
      <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("form_manual_entry")}</DialogTitle>
          <p className="text-xs text-muted-foreground pt-1">{t("form_manual_entry_desc")}</p>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="manual-uid">
              {t("university_id")} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="manual-uid"
              dir="ltr"
              required
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              placeholder={t("form_university_id_placeholder")}
              className="font-mono"
            />
          </div>

          {fields.map((f) => {
            const val = answers[f.id];
            const strVal = typeof val === "string" ? val : "";
            return (
              <div key={f.id} className="space-y-1.5">
                <Label className="text-xs">
                  {f.label} <span className="text-muted-foreground">({t("optional")})</span>
                </Label>
                {f.type === "textarea" ? (
                  <Textarea rows={2} value={strVal} onChange={(e) => setA(f.id, e.target.value)} />
                ) : f.type === "select" ? (
                  <Select value={strVal} onValueChange={(v) => setA(f.id, v)}>
                    <SelectTrigger className="bg-white">
                      <SelectValue placeholder={t("dropdown_placeholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {(f.options ?? []).map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : f.type === "single_choice" ? (
                  <RadioGroup value={strVal} onValueChange={(v) => setA(f.id, v)}>
                    {(f.options ?? []).map((opt) => (
                      <div key={opt} className="flex items-center gap-2">
                        <RadioGroupItem value={opt} id={`m-${f.id}-${opt}`} />
                        <Label htmlFor={`m-${f.id}-${opt}`} className="text-xs font-normal cursor-pointer">
                          {opt}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                ) : f.type === "multi_choice" ? (
                  <div className="space-y-1.5">
                    {(f.options ?? []).map((opt) => {
                      const arr = Array.isArray(val) ? val : [];
                      const checked = arr.includes(opt);
                      return (
                        <div key={opt} className="flex items-center gap-2">
                          <Checkbox
                            id={`m-${f.id}-${opt}`}
                            checked={checked}
                            onCheckedChange={(c) =>
                              setA(f.id, c ? [...arr, opt] : arr.filter((x) => x !== opt))
                            }
                          />
                          <Label htmlFor={`m-${f.id}-${opt}`} className="text-xs font-normal cursor-pointer">
                            {opt}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                ) : f.type === "file" ? (
                  <FileUpload
                    kind="form"
                    value={strVal || null}
                    onChange={(fid) => setA(f.id, fid ?? "")}
                  />
                ) : (
                  <Input
                    type={
                      f.type === "number" ||
                      f.type === "email" ||
                      f.type === "tel" ||
                      f.type === "date" ||
                      f.type === "time"
                        ? f.type
                        : "text"
                    }
                    value={strVal}
                    onChange={(e) => setA(f.id, e.target.value)}
                  />
                )}
              </div>
            );
          })}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
