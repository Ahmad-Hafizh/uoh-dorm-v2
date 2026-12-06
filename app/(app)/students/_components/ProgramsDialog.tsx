"use client";

import { GraduationCap, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/EmptyState";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function ProgramsDialog({ state }: { state: StudentsPageState }) {
  const {
    programsModalOpen,
    setProgramsModalOpen,
    t,
    openNewProgram,
    programSearch,
    setProgramSearch,
    programs,
    openEditProgram,
    deleteProgram,
    isAdmin,
  } = state;

  const filteredPrograms = programs.filter((p) => {
    if (!programSearch.trim()) return true;
    const q = programSearch.toLowerCase();
    return (
      (p.nameAr ?? "").toLowerCase().includes(q) ||
      (p.nameEn ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <Dialog open={programsModalOpen} onOpenChange={setProgramsModalOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader className="text-start pe-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary shrink-0" />
                <span>{t("manage_programs")}</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                {t("students_programs_dialog_desc")}
              </DialogDescription>
            </div>
            {isAdmin && (
              <Button
                variant="pillPrimary"
                size="sm"
                onClick={openNewProgram}
                className="gap-1.5 w-full sm:w-auto"
                data-testid="add-new-program-btn"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("add_program")}</span>
              </Button>
            )}
          </div>
        </DialogHeader>

        {/* Pill search box for programs */}
        <div className="relative">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={t("students_programs_search_placeholder")}
            value={programSearch}
            onChange={(e) => setProgramSearch(e.target.value)}
            className="rounded-full bg-white border-slate-200 shadow-control ps-9"
          />
        </div>

        {filteredPrograms.length === 0 ? (
          <EmptyState icon={GraduationCap} title={t("no_programs_found")} compact />
        ) : (
          <>
            {/* Desktop Table (md+) */}
            <div className="hidden md:block rounded-2xl border border-border-subtle overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t("program_name_ar")}</TableHead>
                    <TableHead>{t("program_name_en")}</TableHead>
                    {isAdmin && <TableHead className="text-end w-24">{t("actions")}</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPrograms.map((p) => (
                    <TableRow key={p.id} data-testid={`program-row-${p.id}`}>
                      <TableCell className="font-medium text-slate-900" dir="rtl">
                        {p.nameAr || "—"}
                      </TableCell>
                      <TableCell className="text-slate-700" dir="ltr">
                        {p.nameEn || "—"}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-end">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-slate-600 hover:text-primary"
                              onClick={() => openEditProgram(p)}
                              title={t("edit_program")}
                              aria-label={t("edit_program")}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                              onClick={() => deleteProgram(p)}
                              title={t("delete_program")}
                              aria-label={t("delete_program")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Stacked Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {filteredPrograms.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-border-subtle bg-white p-3.5 shadow-control flex items-start justify-between gap-3"
                  data-testid={`program-card-${p.id}`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-semibold text-slate-900 break-words" dir="rtl">
                      {p.nameAr || "—"}
                    </div>
                    <div className="text-xs text-slate-600 break-words" dir="ltr">
                      {p.nameEn || "—"}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-slate-600 hover:text-primary"
                        onClick={() => openEditProgram(p)}
                        title={t("edit_program")}
                        aria-label={t("edit_program")}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                        onClick={() => deleteProgram(p)}
                        title={t("delete_program")}
                        aria-label={t("delete_program")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
