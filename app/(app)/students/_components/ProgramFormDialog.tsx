"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function ProgramFormDialog({ state }: { state: StudentsPageState }) {
  const {
    programFormOpen,
    setProgramFormOpen,
    editingProgram,
    t,
    saveProgram,
    programForm,
    setProgramForm,
    savingProgram,
  } = state;
  return (
    <Dialog open={programFormOpen} onOpenChange={setProgramFormOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editingProgram ? t("edit_program") : t("add_program")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={saveProgram} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              {t("program_name_ar")} <span className="text-destructive">*</span>
            </Label>
            <Input
              required
              dir="rtl"
              placeholder="مثال: هندسة البرمجيات"
              value={programForm.name_ar}
              onChange={(e) => setProgramForm({ ...programForm, name_ar: e.target.value })}
              className="text-xs text-start"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              {t("program_name_en")} <span className="text-destructive">*</span>
            </Label>
            <Input
              required
              dir="ltr"
              placeholder="e.g. Software Engineering"
              value={programForm.name_en}
              onChange={(e) => setProgramForm({ ...programForm, name_en: e.target.value })}
              className="text-xs text-start"
            />
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setProgramFormOpen(false)}
              disabled={savingProgram}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={savingProgram}>
              {savingProgram ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
