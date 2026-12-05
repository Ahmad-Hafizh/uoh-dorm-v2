"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
    <Dialog open={programFormOpen} onOpenChange={(next) => !savingProgram && setProgramFormOpen(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editingProgram ? t("edit_program") : t("add_program")}</DialogTitle>
          <DialogDescription>
            {editingProgram ? t("students_program_form_edit_desc") : t("students_program_form_add_desc")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={saveProgram} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              {t("program_name_ar")} <span className="text-destructive">*</span>
            </Label>
            <Input
              required
              dir="rtl"
              placeholder={t("students_program_ar_placeholder")}
              value={programForm.nameAr}
              onChange={(e) => setProgramForm({ ...programForm, nameAr: e.target.value })}
              className="text-start"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              {t("program_name_en")} <span className="text-destructive">*</span>
            </Label>
            <Input
              required
              dir="ltr"
              placeholder={t("students_program_en_placeholder")}
              value={programForm.nameEn}
              onChange={(e) => setProgramForm({ ...programForm, nameEn: e.target.value })}
              className="text-start"
            />
          </div>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => setProgramFormOpen(false)}
              disabled={savingProgram}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={savingProgram}
              className="w-full sm:w-auto gap-1.5"
            >
              {savingProgram && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t("save")}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
