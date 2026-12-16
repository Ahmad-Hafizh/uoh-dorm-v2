"use client";

import * as React from "react";
import { BookOpen, Check, ChevronsUpDown, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/context/I18nContext";
import {
  normalizeBilingualSearch,
  UOH_STUDY_PROGRAMS,
  type UohStudyProgramOption,
} from "@/lib/catalog/study-programs";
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
    programs,
  } = state;

  const { lang } = useI18n();
  const [presetOpen, setPresetOpen] = React.useState(false);
  const [presetQuery, setPresetQuery] = React.useState("");

  const existingKeys = React.useMemo(() => {
    const keys = new Set<string>();
    for (const p of programs) {
      if (p.nameEn?.trim()) keys.add(normalizeBilingualSearch(p.nameEn));
      if (p.nameAr?.trim()) keys.add(normalizeBilingualSearch(p.nameAr));
    }
    return keys;
  }, [programs]);

  const isPresetAdded = React.useCallback(
    (preset: UohStudyProgramOption) =>
      existingKeys.has(normalizeBilingualSearch(preset.nameEn)) ||
      existingKeys.has(normalizeBilingualSearch(preset.nameAr)),
    [existingKeys],
  );

  const selectedPreset = React.useMemo(() => {
    const en = normalizeBilingualSearch(programForm.nameEn);
    const ar = normalizeBilingualSearch(programForm.nameAr);
    if (!en && !ar) return null;
    return (
      UOH_STUDY_PROGRAMS.find(
        (p) =>
          (en && normalizeBilingualSearch(p.nameEn) === en) ||
          (ar && normalizeBilingualSearch(p.nameAr) === ar),
      ) ?? null
    );
  }, [programForm.nameEn, programForm.nameAr]);

  const filteredPresets = React.useMemo(() => {
    const q = normalizeBilingualSearch(presetQuery);
    if (!q) return UOH_STUDY_PROGRAMS;
    return UOH_STUDY_PROGRAMS.filter((p) => {
      const haystack = normalizeBilingualSearch(
        `${p.nameEn} ${p.nameAr} ${p.collegeEn} ${p.collegeAr}`,
      );
      return haystack.includes(q);
    });
  }, [presetQuery]);

  const handleSelectPreset = (preset: UohStudyProgramOption) => {
    setProgramForm({
      ...programForm,
      nameEn: preset.nameEn,
      nameAr: preset.nameAr,
    });
    setPresetOpen(false);
    setPresetQuery("");
  };

  return (
    <Dialog
      open={programFormOpen}
      onOpenChange={(next) => {
        if (savingProgram) return;
        if (!next) {
          setPresetOpen(false);
          setPresetQuery("");
        }
        setProgramFormOpen(next);
      }}
    >
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{editingProgram ? t("edit_program") : t("add_program")}</DialogTitle>
          <DialogDescription>
            {editingProgram
              ? t("students_program_form_edit_desc")
              : t("students_program_form_add_desc")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={saveProgram} className="space-y-4 pt-2">
          {!editingProgram && (
            <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <Label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>{t("students_program_preset_label")}</span>
              </Label>
              <Popover open={presetOpen} onOpenChange={setPresetOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    shape="rounded"
                    role="combobox"
                    aria-expanded={presetOpen}
                    className={cn(
                      "w-full justify-between bg-white text-start font-normal min-h-10 sm:h-9 px-3 text-base sm:text-sm",
                      !selectedPreset && "text-muted-foreground",
                    )}
                    data-testid="program-preset-combobox-trigger"
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      <BookOpen className="h-4 w-4 shrink-0 text-primary/70" />
                      <span className="truncate">
                        {selectedPreset
                          ? lang === "ar"
                            ? `${selectedPreset.nameAr} — ${selectedPreset.nameEn}`
                            : `${selectedPreset.nameEn} — ${selectedPreset.nameAr}`
                          : t("students_program_preset_placeholder")}
                      </span>
                    </span>
                    <ChevronsUpDown className="ms-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-[calc(100vw-3rem)] max-w-[460px] p-0"
                  align="start"
                >
                  <Command shouldFilter={false}>
                    <CommandInput
                      value={presetQuery}
                      onValueChange={setPresetQuery}
                      placeholder={t("students_program_preset_search_placeholder")}
                      data-testid="program-preset-search-input"
                    />
                    <CommandList
                      className="max-h-64 overflow-y-auto"
                      onWheel={(e) => e.stopPropagation()}
                    >
                      {filteredPresets.length === 0 ? (
                        <CommandEmpty>{t("students_program_preset_empty")}</CommandEmpty>
                      ) : (
                        <CommandGroup>
                          {filteredPresets.map((preset) => {
                            const added = isPresetAdded(preset);
                            const isSelected = selectedPreset?.code === preset.code;
                            return (
                              <CommandItem
                                key={preset.code}
                                value={preset.code}
                                disabled={added}
                                onSelect={() => {
                                  if (!added) handleSelectPreset(preset);
                                }}
                                data-testid={`program-preset-${preset.code}`}
                                className={cn(
                                  "flex items-center justify-between gap-2 py-2 px-3",
                                  added ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
                                )}
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-medium text-slate-900">
                                    <span className="truncate">
                                      {lang === "ar" ? preset.nameAr : preset.nameEn}
                                    </span>
                                    <span className="text-xs font-normal text-slate-500 truncate">
                                      ({lang === "ar" ? preset.nameEn : preset.nameAr})
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {lang === "ar" ? preset.collegeAr : preset.collegeEn}
                                  </div>
                                </div>
                                {added ? (
                                  <Badge
                                    variant="secondary"
                                    className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  >
                                    {t("students_program_already_added")}
                                  </Badge>
                                ) : (
                                  <Check
                                    className={cn(
                                      "h-4 w-4 shrink-0 text-primary",
                                      isSelected ? "opacity-100" : "opacity-0",
                                    )}
                                  />
                                )}
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <p className="type-meta text-slate-500 leading-relaxed">
                {t("students_program_preset_hint")}
              </p>
            </div>
          )}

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
