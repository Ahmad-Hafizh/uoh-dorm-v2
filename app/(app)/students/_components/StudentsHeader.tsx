"use client";

import {
  ChevronDown,
  FileUp,
  GraduationCap,
  MoreHorizontal,
  Plus,
  Printer,
  Settings,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/context/I18nContext";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentForm } from "./StudentForm";
import { StudentsImportDialog } from "./StudentsImportDialog";

export function StudentsHeader({ state }: { state: StudentsPageState }) {
  const { dir } = useI18n();
  const isRtl = dir === "rtl";
  const {
    t,
    loadError,
    isAdmin,
    canManageStudents,
    canExportStudents,
    canDormSettings,
    selectedIds,
    openPrintBuilder,
    setPrintSettingsOpen,
    setProgramsModalOpen,
    setImportModalOpen,
    open,
    setOpen,
    openNew,
    editing,
  } = state;

  return (
    <>
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 print:hidden"
        data-testid="students-header"
      >
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("students")}
        </h1>

        {!loadError && (
          <div className="flex items-center gap-2">
            {/* Desktop Print Table Circle Button */}
            {canExportStudents && (
              <button
                type="button"
                onClick={() => openPrintBuilder(selectedIds.size > 0 ? "selected" : "filtered")}
                title={t("print_table_builder")}
                aria-label={t("print_table_builder")}
                data-testid="print-build-table-btn"
                className="relative hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <Printer className="h-4 w-4" />
                {selectedIds.size > 0 && (
                  <span
                    dir="ltr"
                    className="absolute -top-1 -end-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold tabular-nums text-white"
                  >
                    {selectedIds.size}
                  </span>
                )}
              </button>
            )}

            {/* Consolidated Manage Dropdown (Desktop pill / Mobile circle icon) */}
            {(canExportStudents || canManageStudents || isAdmin || canDormSettings) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    data-testid="students-manage-menu-btn"
                    aria-label={t("students_manage_menu")}
                    className="inline-flex h-10 w-10 sm:h-9 sm:w-auto items-center justify-center sm:gap-1.5 rounded-full border border-slate-200 bg-white sm:px-3.5 text-slate-700 shadow-control type-action font-semibold transition-colors hover:bg-slate-50 hover:text-slate-900"
                  >
                    <MoreHorizontal className="h-4 w-4 sm:hidden" />
                    <SlidersHorizontal className="hidden sm:block h-3.5 w-3.5 text-slate-500" />
                    <span className="hidden sm:inline">{t("students_manage_menu")}</span>
                    <ChevronDown className="hidden sm:block h-3.5 w-3.5 opacity-60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-56">
                  {canExportStudents && (
                    <DropdownMenuItem
                      onClick={() =>
                        openPrintBuilder(selectedIds.size > 0 ? "selected" : "filtered")
                      }
                      className="sm:hidden gap-2 cursor-pointer type-action"
                      data-testid="mobile-print-build-table-btn"
                    >
                      <Printer className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>{t("print_table_builder")}</span>
                      {selectedIds.size > 0 && (
                        <span
                          dir="ltr"
                          className="ms-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 type-badge font-bold tabular-nums text-white"
                        >
                          {selectedIds.size}
                        </span>
                      )}
                    </DropdownMenuItem>
                  )}

                  {canManageStudents && (
                    <DropdownMenuItem
                      onClick={() => setImportModalOpen(true)}
                      className="gap-2 cursor-pointer type-action"
                      data-testid="import-students-btn"
                    >
                      <FileUp className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                      <span>{t("students_import_csv")}</span>
                    </DropdownMenuItem>
                  )}

                  {isAdmin && (
                    <DropdownMenuItem
                      onClick={() => setProgramsModalOpen(true)}
                      className="gap-2 cursor-pointer type-action"
                      data-testid="manage-programs-btn"
                    >
                      <GraduationCap className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>{t("manage_programs")}</span>
                    </DropdownMenuItem>
                  )}

                  {canDormSettings && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setPrintSettingsOpen(true)}
                        className="gap-2 cursor-pointer type-action"
                        data-testid="students-print-settings-btn"
                      >
                        <Settings className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span>{t("print_settings")}</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Primary Add Student CTA */}
            {canManageStudents && (
              <Button
                variant="pillPrimary"
                onClick={openNew}
                className="gap-1.5"
                data-testid="add-student-btn"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="sm:hidden">{t("students_add_short")}</span>
                <span className="hidden sm:inline">{t("add_student")}</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Controlled Add / Edit Student Modal (Desktop size="xl", Mobile Bottom Sheet) */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="xl">
          <DialogHeader>
            <DialogTitle className="type-section-title font-bold text-slate-900">
              {editing ? t("edit_profile") : t("add_student")}
            </DialogTitle>
            <DialogDescription className="type-meta text-slate-500">
              {editing ? t("students_form_edit_desc") : t("students_form_add_desc")}
            </DialogDescription>
          </DialogHeader>
          <StudentForm state={state} />
        </DialogContent>
      </Dialog>

      {/* Controlled CSV Import Modal */}
      <StudentsImportDialog state={state} />
    </>
  );
}
