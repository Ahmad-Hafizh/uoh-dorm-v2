"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, GraduationCap } from "lucide-react";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentForm } from "./StudentForm";
import { StudentsImportDialog } from "./StudentsImportDialog";

export function StudentsHeader({ state }: { state: StudentsPageState }) {
  const { t, rows, isAdmin, setProgramsModalOpen, open, setOpen, openNew, editing } = state;
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("students")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {rows.length} {t("students").toLowerCase()}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isAdmin && (
          <Button
            variant="outline"
            onClick={() => setProgramsModalOpen(true)}
            className="gap-2"
            data-testid="manage-programs-btn"
          >
            <GraduationCap className="h-4 w-4 text-indigo-600" />
            {t("manage_programs")}
          </Button>
        )}

        {/* Bulk upload from CSV */}
        <StudentsImportDialog state={state} />

        {/* Add / Edit Student Dialog */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="gap-2" data-testid="add-student-btn">
              <Plus className="h-4 w-4" /> {t("add_student")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editing ? t("edit") : t("add_student")}</DialogTitle>
            </DialogHeader>
            <StudentForm state={state} />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
