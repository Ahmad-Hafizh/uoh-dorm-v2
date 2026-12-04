"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Search, Trash2, Pencil, GraduationCap } from "lucide-react";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function ProgramsDialog({ state }: { state: StudentsPageState }) {
  const {
    programsModalOpen,
    setProgramsModalOpen,
    t,
    openNewProgram,
    lang,
    programSearch,
    setProgramSearch,
    programs,
    openEditProgram,
    deleteProgram,
    isAdmin,
  } = state;
  return (
    <Dialog open={programsModalOpen} onOpenChange={setProgramsModalOpen}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-4">
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-indigo-600" />
              {t("manage_programs")}
            </DialogTitle>
            {isAdmin && (
              <Button
                size="sm"
                onClick={openNewProgram}
                className="gap-1.5"
                data-testid="add-new-program-btn"
              >
                <Plus className="h-4 w-4" />
                {t("add_program")}
              </Button>
            )}
          </div>
        </DialogHeader>

        {/* Search box for programs */}
        <div className="relative pt-2">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={lang === "ar" ? "ابحث في البرامج الدراسية..." : "Search study programs..."}
            value={programSearch}
            onChange={(e) => setProgramSearch(e.target.value)}
            className="ps-9 text-xs"
          />
        </div>

        <div className="border rounded-md overflow-hidden mt-3">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-b text-slate-600 font-semibold">
              <tr>
                <th className="px-3 py-2.5 text-start">{t("program_name_ar")}</th>
                <th className="px-3 py-2.5 text-start">{t("program_name_en")}</th>
                {isAdmin && <th className="px-3 py-2.5 text-end w-24">{t("actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {programs
                .filter((p) => {
                  if (!programSearch.trim()) return true;
                  const q = programSearch.toLowerCase();
                  return (
                    (p.nameAr ?? "").toLowerCase().includes(q) ||
                    (p.nameEn ?? "").toLowerCase().includes(q)
                  );
                })
                .map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/70"
                    data-testid={`program-row-${p.id}`}
                  >
                    <td className="px-3 py-2.5 font-medium text-slate-900" dir="rtl">
                      {p.nameAr || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700" dir="ltr">
                      {p.nameEn || "—"}
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2.5 text-end">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-slate-600 hover:text-indigo-600"
                            onClick={() => openEditProgram(p)}
                            title={t("edit_program")}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-slate-600 hover:text-destructive"
                            onClick={() => deleteProgram(p)}
                            title={t("delete_program")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              {programs.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-3 py-6 text-center text-muted-foreground">
                    {t("no_programs_found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
