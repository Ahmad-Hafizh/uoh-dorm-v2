"use client";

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
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Clock, AlertTriangle, Loader2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { FormFillState } from "../_lib/useFormFill";

export function FormFillContent({ state }: { state: FormFillState }) {
  const { form, t, lang, isClosed, submit, answers, setA, onClose, saving, isEdit } = state;
  return (
    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{form.title}</DialogTitle>
        {form.description && (
          <p className="text-sm text-muted-foreground pt-1 leading-relaxed">{form.description}</p>
        )}
        {form.closes_at && (
          <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-md mt-2">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t("form_deadline")}:{" "}
              {new Date(form.closes_at).toLocaleString(lang === "ar" ? "ar-SA" : "en-US")}
            </span>
          </div>
        )}
      </DialogHeader>

      {isClosed && (
        <Alert variant="destructive" className="mt-2">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{t("form_closed")}</AlertTitle>
          <AlertDescription>{t("form_closed_warning")}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={submit} className="space-y-5 pt-2" data-testid="form-fill">
        {form.questions.map((q, idx) => {
          const isReq = Boolean(q.is_required || q.required);
          const val = answers[q.id];
          const strVal = typeof val === "string" ? val : "";

          return (
            <div key={q.id} className="space-y-2" data-testid={`fill-q-${idx}`}>
              <Label className="text-sm font-medium">
                {q.label} {isReq && <span className="text-destructive">*</span>}
              </Label>

              {q.type === "text" && (
                <Input
                  disabled={isClosed}
                  value={strVal}
                  onChange={(e) => setA(q.id, e.target.value)}
                />
              )}

              {q.type === "textarea" && (
                <Textarea
                  disabled={isClosed}
                  rows={3}
                  value={strVal}
                  onChange={(e) => setA(q.id, e.target.value)}
                />
              )}

              {q.type === "number" && (
                <Input
                  disabled={isClosed}
                  type="number"
                  value={strVal}
                  onChange={(e) => setA(q.id, e.target.value)}
                />
              )}

              {q.type === "date" && (
                <Input
                  disabled={isClosed}
                  type="date"
                  value={strVal}
                  onChange={(e) => setA(q.id, e.target.value)}
                />
              )}

              {q.type === "time" && (
                <Input
                  disabled={isClosed}
                  type="time"
                  value={strVal}
                  onChange={(e) => setA(q.id, e.target.value)}
                />
              )}

              {q.type === "dropdown" && (
                <Select disabled={isClosed} value={strVal} onValueChange={(v) => setA(q.id, v)}>
                  <SelectTrigger className="w-full bg-white">
                    <SelectValue placeholder={t("dropdown_placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {(q.options || []).map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {q.type === "file" && (
                <div className="space-y-1.5">
                  <FileUpload
                    kind="forms"
                    value={strVal || null}
                    onChange={(fileId) => setA(q.id, fileId || "")}
                  />
                </div>
              )}

              {q.type === "single_choice" && (
                <RadioGroup disabled={isClosed} value={strVal} onValueChange={(v) => setA(q.id, v)}>
                  {(q.options || []).map((opt) => (
                    <div key={opt} className="flex items-center gap-2">
                      <RadioGroupItem value={opt} id={`${q.id}-${opt}`} />
                      <Label htmlFor={`${q.id}-${opt}`} className="text-sm cursor-pointer">
                        {opt}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              )}

              {q.type === "multi_choice" && (
                <div className="space-y-2">
                  {(q.options || []).map((opt) => {
                    const arr = Array.isArray(val) ? (val as string[]) : [];
                    const checked = arr.includes(opt);
                    return (
                      <div key={opt} className="flex items-center gap-2">
                        <Checkbox
                          disabled={isClosed}
                          id={`${q.id}-${opt}`}
                          checked={checked}
                          onCheckedChange={(v) => {
                            const next = v ? [...arr, opt] : arr.filter((x) => x !== opt);
                            setA(q.id, next);
                          }}
                        />
                        <Label htmlFor={`${q.id}-${opt}`} className="text-sm cursor-pointer">
                          {opt}
                        </Label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          {!isClosed && (
            <Button type="submit" disabled={saving} data-testid="submit-response-btn">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : isEdit ? t("update_response") : t("submit")}
            </Button>
          )}
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
