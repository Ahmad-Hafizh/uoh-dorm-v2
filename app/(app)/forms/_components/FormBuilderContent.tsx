"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Trash2, GripVertical, Clock, Loader2 } from "lucide-react";
import { QuestionType } from "../_lib/types";
import { QUESTION_TYPES } from "../_lib/constants";
import { FormBuilderState } from "../_lib/useFormBuilder";

export function FormBuilderContent({ state }: { state: FormBuilderState }) {
  const {
    initial,
    t,
    submit,
    title,
    setTitle,
    description,
    setDescription,
    isActive,
    setIsActive,
    closesAt,
    setClosesAt,
    lang,
    addQ,
    questions,
    updQ,
    rmQ,
    onOpenChange,
    saving,
  } = state;
  return (
    <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{initial ? t("edit_form") : t("new_form")}</DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-5 pt-2" data-testid="form-builder">
        <div className="space-y-1.5">
          <Label>{t("form_title")}</Label>
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            data-testid="form-title-input"
          />
        </div>

        <div className="space-y-1.5">
          <Label>{t("form_description")}</Label>
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 pt-1 border-t border-slate-100">
          {/* Active Toggle */}
          <div className="flex items-center gap-2 pt-2">
            <Switch id="active" checked={isActive} onCheckedChange={setIsActive} />
            <Label htmlFor="active" className="cursor-pointer">
              {t("form_active")}
            </Label>
          </div>

          {/* Deadline / Closes At */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="closes_at" className="text-xs font-medium flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                {t("form_deadline")}
              </Label>
              {closesAt && (
                <button
                  type="button"
                  onClick={() => setClosesAt("")}
                  className="text-[11px] text-destructive hover:underline"
                >
                  {lang === "ar" ? "إلغاء الموعد" : "Clear"}
                </button>
              )}
            </div>
            <Input
              id="closes_at"
              type="datetime-local"
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>

        {/* Question Builder */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-semibold">{t("form_questions")}</Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addQ}
              className="gap-1.5"
              data-testid="add-question-btn"
            >
              <Plus className="h-3.5 w-3.5" /> {t("add_question")}
            </Button>
          </div>

          {questions.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-6 rounded-md border border-dashed border-slate-200">
              {t("no_questions")}
            </div>
          )}

          {questions.map((q, idx) => {
            const needsOptions =
              q.type === "single_choice" || q.type === "multi_choice" || q.type === "dropdown";
            return (
              <Card
                key={q.id}
                className="p-4 bg-slate-50 border-slate-200"
                data-testid={`question-item-${idx}`}
              >
                <div className="flex items-start gap-2">
                  <GripVertical className="h-4 w-4 text-slate-400 mt-2 shrink-0" />
                  <div className="flex-1 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
                      <div className="space-y-1.5">
                        <Label className="text-xs">{t("question_label")}</Label>
                        <Input
                          required
                          value={q.label}
                          onChange={(e) => updQ(idx, { label: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">{t("question_type")}</Label>
                        <Select
                          value={q.type}
                          onValueChange={(v) => updQ(idx, { type: v as QuestionType })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {QUESTION_TYPES.map((qt) => (
                              <SelectItem key={qt} value={qt}>
                                {t(`q_${qt}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {needsOptions && (
                      <div className="space-y-1.5">
                        <Label className="text-xs">{t("question_options")}</Label>
                        <Textarea
                          rows={3}
                          placeholder={
                            lang === "ar" ? "أدخل خياراً في كل سطر" : "One option per line"
                          }
                          value={(q.options || []).join("\n")}
                          onChange={(e) =>
                            updQ(idx, {
                              options: e.target.value
                                .split("\n")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <Switch
                        checked={Boolean(q.is_required || q.required)}
                        onCheckedChange={(v) => updQ(idx, { required: v, is_required: v })}
                        id={`req-${idx}`}
                      />
                      <Label htmlFor={`req-${idx}`} className="text-xs cursor-pointer">
                        {t("question_required")}
                      </Label>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive shrink-0"
                    onClick={() => rmQ(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={saving} data-testid="save-form-btn">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
