"use client";

import { AlertTriangle, Check, Lock } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/context/I18nContext";
import {
  STAFF_PRESETS,
  STAFF_PRESET_SCOPES,
  STAFF_SCOPE_GROUPS,
  detectPresetFromScopes,
  hasSensitiveScopes,
  sanitizeStaffScopes,
  type StaffPreset,
  type StaffScope,
} from "@/lib/rbac-shared";
import { cn } from "@/lib/utils";
import { PRESET_DESC_KEYS, PRESET_LABEL_KEYS } from "../_lib/constants";

interface ScopeMatrixEditorProps {
  scopes: StaffScope[];
  onChange: (next: StaffScope[]) => void;
  isStudentTarget?: boolean;
  disabled?: boolean;
}

export function ScopeMatrixEditor({
  scopes,
  onChange,
  isStudentTarget = false,
  disabled = false,
}: ScopeMatrixEditorProps) {
  const { t } = useI18n();
  const normalized = sanitizeStaffScopes(scopes);
  const selectedSet = new Set<StaffScope>(normalized);
  const activePreset = detectPresetFromScopes(normalized);
  const sensitiveSelected = isStudentTarget && hasSensitiveScopes(normalized);

  const applyPreset = (preset: StaffPreset) => {
    if (disabled) return;
    onChange(sanitizeStaffScopes(STAFF_PRESET_SCOPES[preset]));
  };

  const toggleScope = (scope: StaffScope, checked: boolean) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    if (checked) next.add(scope);
    else next.delete(scope);
    onChange(sanitizeStaffScopes(Array.from(next)));
  };

  return (
    <div className="space-y-4" data-testid="scope-matrix-editor">
      {/* Presets Header + Custom Status */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t("staff_presets_title")}
            </div>
            <p className="type-meta text-slate-500">{t("staff_presets_subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <span
              dir="ltr"
              className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 type-badge font-semibold text-slate-700 tabular-nums"
            >
              {t("staff_scopes_count").replace("{count}", String(normalized.length))}
            </span>
            {activePreset === "CUSTOM" && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 type-badge font-semibold text-amber-800">
                {t("preset_custom")}
              </span>
            )}
          </div>
        </div>

        {/* 4 Quick Preset Cards */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {STAFF_PRESETS.map((preset) => {
            const isSelected = activePreset === preset;
            const presetCount = STAFF_PRESET_SCOPES[preset].length;
            return (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => applyPreset(preset)}
                data-testid={`preset-card-${preset}`}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary bg-blue-50/70 shadow-control"
                    : "border-slate-200 bg-white hover:border-slate-300",
                  disabled && "cursor-not-allowed opacity-60",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="type-body font-semibold text-slate-900">
                    {t(PRESET_LABEL_KEYS[preset])}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                      isSelected
                        ? "bg-primary text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-500",
                    )}
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    <span dir="ltr">{presetCount}</span>
                  </span>
                </div>
                <span className="type-meta text-slate-500 line-clamp-2">
                  {t(PRESET_DESC_KEYS[preset])}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sensitive Scope Warning Banner for Hybrid Student Assistants */}
      {sensitiveSelected && (
        <div
          role="alert"
          data-testid="sensitive-scope-warning"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-0.5">
            <div className="type-label font-bold">{t("staff_sensitive_warning_title")}</div>
            <p className="type-meta text-amber-900 leading-relaxed">
              {t("staff_sensitive_warning_desc")}
            </p>
          </div>
        </div>
      )}

      {/* 9 Module Groups & 19 Granular Scopes */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {t("staff_scope_matrix_title")}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {STAFF_SCOPE_GROUPS.map((group) => (
            <div
              key={group.id}
              className="space-y-2 rounded-2xl border border-border bg-white p-3.5 shadow-control"
            >
              <div className="border-b border-slate-100 pb-2 text-xs font-bold text-slate-800">
                {t(group.labelKey)}
              </div>

              <div className="space-y-2">
                {group.scopes.map((item) => {
                  const checked = selectedSet.has(item.scope);
                  const checkboxId = `scope-${item.scope.replace(":", "-")}`;
                  return (
                    <label
                      key={item.scope}
                      htmlFor={checkboxId}
                      className={cn(
                        "flex items-start gap-2.5 rounded-xl p-1.5 transition-colors",
                        !disabled && "cursor-pointer hover:bg-slate-50/80",
                        checked && "bg-blue-50/40",
                      )}
                    >
                      <Checkbox
                        id={checkboxId}
                        checked={checked}
                        disabled={disabled}
                        onCheckedChange={(val) => toggleScope(item.scope, Boolean(val))}
                        className="mt-0.5"
                        data-testid={`scope-checkbox-${item.scope}`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="type-label font-semibold text-slate-900">
                            {t(item.labelKey)}
                          </span>
                          {item.sensitive && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-rose-700">
                              <Lock className="h-2.5 w-2.5 shrink-0" />
                              <span>{t("staff_scope_sensitive_tag")}</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] leading-snug text-slate-500">
                          {t(item.descKey)}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
