"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Check, Loader2, Search, UserCheck, X } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import {
  STAFF_PRESET_SCOPES,
  sanitizeStaffScopes,
  type StaffScope,
} from "@/lib/rbac-shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { EligibleStudent, StaffMember } from "../_lib/types";
import { ScopeMatrixEditor } from "./ScopeMatrixEditor";
import { StaffAvatar } from "./StaffAvatar";

interface AssignStudentAssistantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: StaffMember | null;
  onSaved: () => void;
}

export function AssignStudentAssistantDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: AssignStudentAssistantDialogProps) {
  const { t, lang } = useI18n();
  const isEdit = Boolean(editing);

  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<EligibleStudent[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<EligibleStudent | null>(null);

  const [staffTitle, setStaffTitle] = useState("");
  const [scopes, setScopes] = useState<StaffScope[]>(() =>
    sanitizeStaffScopes(STAFF_PRESET_SCOPES.MUSYRIF_ASSISTANT),
  );
  const [saving, setSaving] = useState(false);

  // Sync dialog fields when opened
  useEffect(() => {
    if (!open) return;
    if (editing) {
      setSelectedStudent({
        id: editing.id,
        name: editing.name,
        arabicName: editing.arabic_name,
        universityId: editing.university_id,
        roomNumber: editing.room_number,
        residenceStatus: editing.residence_status,
      });
      setStaffTitle(editing.staff_title ?? "");
      setScopes(
        editing.staff_scopes.length > 0
          ? sanitizeStaffScopes(editing.staff_scopes)
          : sanitizeStaffScopes(STAFF_PRESET_SCOPES.MUSYRIF_ASSISTANT),
      );
    } else {
      setQuery("");
      setSelectedStudent(null);
      setStaffTitle("");
      setScopes(sanitizeStaffScopes(STAFF_PRESET_SCOPES.MUSYRIF_ASSISTANT));
    }
  }, [open, editing]);

  // Debounced student lookup (250ms) in Create mode
  useEffect(() => {
    if (!open || isEdit) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get<EligibleStudent[]>("/staff/eligible-students", {
          params: query.trim() ? { q: query.trim() } : undefined,
        });
        if (active) {
          setCandidates(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (active) setCandidates([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, isEdit, query]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isEdit && !selectedStudent) {
      toast.error(t("staff_select_student_required"));
      return;
    }
    if (scopes.length === 0) {
      toast.error(t("staff_scope_required"));
      return;
    }

    setSaving(true);
    try {
      if (isEdit && editing) {
        await api.patch(`/staff/delegations/${editing.id}`, {
          staffScopes: scopes,
          staffTitle: staffTitle.trim() || null,
        });
        toast.success(t("staff_assistant_updated_toast"));
      } else if (selectedStudent) {
        await api.post("/staff/delegations", {
          userId: selectedStudent.id,
          staffScopes: scopes,
          staffTitle: staffTitle.trim() || null,
        });
        toast.success(t("staff_assistant_assigned_toast"));
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent size="xl" className="gap-4 max-h-[90vh] flex flex-col">
        <DialogHeader className="pe-8 shrink-0">
          <DialogTitle className="type-section-title font-bold text-slate-900">
            {isEdit ? t("staff_edit_assistant_title") : t("staff_assign_assistant_title")}
          </DialogTitle>
          <DialogDescription className="type-meta text-slate-500">
            {isEdit ? t("staff_edit_assistant_desc") : t("staff_assign_assistant_desc")}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 overflow-y-auto pe-1"
          data-testid="assign-assistant-form"
        >
          {/* Student Selector or Locked Summary */}
          {isEdit && editing ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-slate-50/70 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <StaffAvatar
                  name={lang === "ar" && editing.arabic_name ? editing.arabic_name : editing.name}
                  role="student"
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="truncate type-body font-semibold text-slate-900">
                    {lang === "ar" && editing.arabic_name ? editing.arabic_name : editing.name}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 type-meta text-slate-500">
                    {editing.university_id && (
                      <span dir="ltr" className="font-mono tabular-nums">
                        {editing.university_id}
                      </span>
                    )}
                    {editing.room_number && (
                      <span>
                        · {t("room")} {editing.room_number}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 type-badge font-semibold text-teal-800">
                <UserCheck className="h-3 w-3 shrink-0" />
                <span>{t("staff_assistant_badge")}</span>
              </span>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-border bg-slate-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <Label className="type-label font-semibold text-slate-700">
                  {t("staff_select_student_label")} <span className="text-rose-500">*</span>
                </Label>
                {selectedStudent && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="type-meta font-semibold text-primary hover:underline"
                  >
                    {t("staff_change_student")}
                  </button>
                )}
              </div>

              {selectedStudent ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/40 bg-blue-50/60 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <StaffAvatar
                      name={
                        lang === "ar" && selectedStudent.arabicName
                          ? selectedStudent.arabicName
                          : selectedStudent.name
                      }
                      role="student"
                    />
                    <div className="min-w-0">
                      <div className="truncate type-body font-semibold text-slate-900">
                        {lang === "ar" && selectedStudent.arabicName
                          ? selectedStudent.arabicName
                          : selectedStudent.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 type-meta text-slate-600">
                        {selectedStudent.universityId && (
                          <span dir="ltr" className="font-mono tabular-nums">
                            {selectedStudent.universityId}
                          </span>
                        )}
                        {selectedStudent.roomNumber && (
                          <span>
                            · {t("room")} {selectedStudent.roomNumber}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <Check className="h-4 w-4 shrink-0 text-primary" />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t("staff_search_eligible_students")}
                      className="bg-white ps-9 pe-9"
                      data-testid="eligible-student-search"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery("")}
                        aria-label={t("staff_clear_search")}
                        className="absolute end-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                    {searching ? (
                      <div className="flex items-center justify-center gap-2 py-6 type-meta text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        <span>{t("loading")}</span>
                      </div>
                    ) : candidates.length === 0 ? (
                      <div className="py-6 text-center type-meta text-slate-500">
                        {t("staff_no_eligible_students")}
                      </div>
                    ) : (
                      candidates.map((cand) => {
                        const displayName =
                          lang === "ar" && cand.arabicName ? cand.arabicName : cand.name;
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => setSelectedStudent(cand)}
                            data-testid={`eligible-student-option-${cand.id}`}
                            className={cn(
                              "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start transition-colors hover:bg-slate-50",
                            )}
                          >
                            <div className="min-w-0">
                              <div className="truncate type-body font-semibold text-slate-900">
                                {displayName}
                              </div>
                              {lang === "en" && cand.arabicName && (
                                <div className="truncate type-meta text-slate-500">
                                  {cand.arabicName}
                                </div>
                              )}
                            </div>
                            <div className="shrink-0 text-end type-meta text-slate-500">
                              {cand.universityId && (
                                <div dir="ltr" className="font-mono font-medium tabular-nums text-slate-700">
                                  {cand.universityId}
                                </div>
                              )}
                              {cand.roomNumber && (
                                <div>
                                  {t("room")} {cand.roomNumber}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Optional Assistant Title */}
          <div className="space-y-1.5 rounded-2xl border border-border bg-slate-50/60 p-4">
            <Label htmlFor="assistant-title" className="type-label font-semibold text-slate-700">
              {t("staff_title_label")}
            </Label>
            <Input
              id="assistant-title"
              maxLength={80}
              placeholder={t("staff_assistant_title_placeholder")}
              value={staffTitle}
              onChange={(e) => setStaffTitle(e.target.value)}
              className="bg-white"
            />
          </div>

          {/* Granular Scope Matrix */}
          <ScopeMatrixEditor
            scopes={scopes}
            onChange={setScopes}
            isStudentTarget
            disabled={saving}
          />

          {/* Footer Actions */}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={saving || (!isEdit && !selectedStudent) || scopes.length === 0}
              className="w-full sm:w-auto"
              data-testid="assign-assistant-submit"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isEdit ? (
                t("save_changes")
              ) : (
                t("staff_assign_assistant_btn")
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
