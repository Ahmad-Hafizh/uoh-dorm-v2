"use client";

import { GraduationCap, Plus, Printer, Settings } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentForm } from "./StudentForm";
import { StudentsImportDialog } from "./StudentsImportDialog";

export function StudentsHeader({ state }: { state: StudentsPageState }) {
  const {
    t,
    rows,
    loadError,
    isAdmin,
    isAdminOrStaff,
    selectedIds,
    openPrintBuilder,
    setPrintSettingsOpen,
    setProgramsModalOpen,
    open,
    setOpen,
    openNew,
    editing,
  } = state;

  const subtitle =
    !loadError && rows.length > 0
      ? t("students_subtitle_count").replace("{count}", String(rows.length))
      : t("students_subtitle");

  return (
    <PageHeader
      className="print:hidden"
      title={t("students")}
      subtitle={subtitle}
      actions={
        !loadError ? (
          <>
            {isAdminOrStaff && (
              <>
                <Button
                  variant="pillSecondary"
                  onClick={() => openPrintBuilder(selectedIds.size > 0 ? "selected" : "filtered")}
                  className="gap-1.5"
                  data-testid="print-build-table-btn"
                >
                  <Printer className="h-3.5 w-3.5 text-primary" />
                  <span>{t("print_table_builder")}</span>
                  {selectedIds.size > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold tabular-nums text-white">
                      {selectedIds.size}
                    </span>
                  )}
                </Button>
                <Button
                  variant="pillSecondary"
                  onClick={() => setPrintSettingsOpen(true)}
                  className="gap-1.5"
                  data-testid="students-print-settings-btn"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t("print_settings")}</span>
                </Button>
              </>
            )}

            {isAdmin && (
              <Button
                variant="pillSecondary"
                onClick={() => setProgramsModalOpen(true)}
                className="gap-1.5"
                data-testid="manage-programs-btn"
              >
                <GraduationCap className="h-3.5 w-3.5 text-primary" />
                <span>{t("manage_programs")}</span>
              </Button>
            )}

            <StudentsImportDialog state={state} />

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="pillPrimary"
                  onClick={openNew}
                  className="gap-1.5"
                  data-testid="add-student-btn"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("add_student")}</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>{editing ? t("edit") : t("add_student")}</DialogTitle>
                  <DialogDescription>
                    {editing ? t("students_form_edit_desc") : t("students_form_add_desc")}
                  </DialogDescription>
                </DialogHeader>
                <StudentForm state={state} />
              </DialogContent>
            </Dialog>
          </>
        ) : undefined
      }
    />
  );
}
