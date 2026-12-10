"use client";

import {
  FileText,
  GraduationCap,
  Home,
  Loader2,
  Lock,
  ShieldCheck,
  Unlock,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfilePageState } from "../_lib/useProfilePage";
import { PermissionSection } from "./PermissionSection";
import { PermissionRow } from "./PermissionRow";

export function ProfilePermissionsCard({ state }: { state: ProfilePageState }) {
  const {
    isViewingStudent,
    isAdmin,
    t,
    toggleAllPermissions,
    submitPermissions,
    permissionsForm,
    setPermissionsForm,
    savingPermissions,
    enabledPermissionsCount,
    totalPermissionsCount,
    permissionsDirty,
    resetPermissions,
  } = state;

  if (isViewingStudent || !isAdmin) return null;

  const counterLabel = t("profile_perm_enabled_count")
    .replace("{enabled}", String(enabledPermissionsCount))
    .replace("{total}", String(totalPermissionsCount));

  return (
    <section
      className="overflow-hidden rounded-card border border-border bg-white shadow-card"
      data-testid="admin-permissions-card"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="hidden sm:grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-start">
              <h2 className="type-section-title font-bold tracking-tight text-slate-900">
                {t("profile_edit_permissions")}
              </h2>
              <span
                className="inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 type-badge font-semibold tabular-nums text-primary lg:hidden"
                data-testid="permissions-enabled-count-mobile"
              >
                {counterLabel}
              </span>
            </div>
            <p className="mt-0.5 type-meta text-slate-500">{t("profile_permissions_desc")}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className="hidden lg:inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 type-badge font-semibold tabular-nums text-primary"
            data-testid="permissions-enabled-count"
          >
            {counterLabel}
          </span>
          <Button
            type="button"
            variant="pillSecondary"
            size="sm"
            className="flex-1 sm:flex-initial gap-1.5"
            onClick={() => toggleAllPermissions(true)}
          >
            <Unlock className="h-3.5 w-3.5 text-emerald-600" />
            <span>{t("enable_all")}</span>
          </Button>
          <Button
            type="button"
            variant="pillSecondary"
            size="sm"
            className="flex-1 sm:flex-initial gap-1.5"
            onClick={() => toggleAllPermissions(false)}
          >
            <Lock className="h-3.5 w-3.5 text-amber-600" />
            <span>{t("disable_all")}</span>
          </Button>
        </div>
      </div>

      {/* 2x2 Category Grid */}
      <form onSubmit={submitPermissions}>
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-2">
          {/* Category 1: Personal Info */}
          <PermissionSection title={t("personal_info")} icon={User}>
            <PermissionRow
              title={t("arabic_name")}
              description={t("profile_perm_arabic_name_desc")}
              checked={permissionsForm.allowArabicName}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowArabicName: v })}
            />
            <PermissionRow
              title={t("english_name")}
              description={t("profile_perm_english_name_desc")}
              checked={permissionsForm.allowEnglishName}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowEnglishName: v })}
            />
            <PermissionRow
              title={t("phone")}
              description={t("profile_perm_phone_desc")}
              checked={permissionsForm.allowPhone}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowPhone: v })}
            />
            <PermissionRow
              title={t("nationality")}
              description={t("profile_perm_nationality_desc")}
              checked={permissionsForm.allowNationality}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowNationality: v })}
            />
          </PermissionSection>

          {/* Category 2: Academic Info */}
          <PermissionSection title={t("academic_info")} icon={GraduationCap}>
            <PermissionRow
              title={t("university_id")}
              description={t("profile_perm_university_id_desc")}
              checked={false}
              disabled
            />
            <PermissionRow
              title={t("program")}
              description={t("profile_perm_program_desc")}
              checked={permissionsForm.allowProgramStudy}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowProgramStudy: v })}
            />
            <PermissionRow
              title={t("academic_year")}
              description={t("profile_perm_academic_year_desc")}
              checked={permissionsForm.allowAcademicYear}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowAcademicYear: v })}
            />
            <PermissionRow
              title={t("arrival_date")}
              description={t("profile_perm_arrival_date_desc")}
              checked={permissionsForm.allowArrivalDate}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowArrivalDate: v })}
            />
          </PermissionSection>

          {/* Category 3: Residence Info */}
          <PermissionSection title={t("residence_info")} icon={Home}>
            <PermissionRow
              title={t("residence_status")}
              description={t("profile_perm_residence_status_desc")}
              checked={permissionsForm.allowResidenceStatus}
              onChange={(v) =>
                setPermissionsForm({ ...permissionsForm, allowResidenceStatus: v })
              }
            />
            <PermissionRow
              title={t("room_number")}
              description={t("profile_perm_room_number_desc")}
              checked={permissionsForm.allowRoomNumber}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowRoomNumber: v })}
            />
            <PermissionRow
              title={t("residence_address")}
              description={t("profile_perm_address_desc")}
              checked={permissionsForm.allowAddress}
              onChange={(v) => setPermissionsForm({ ...permissionsForm, allowAddress: v })}
            />
          </PermissionSection>

          {/* Category 4: Documents Vault */}
          <PermissionSection title={t("profile_perm_documents_section")} icon={FileText}>
            <PermissionRow
              title={t("profile_perm_documents_title")}
              description={t("profile_perm_documents_desc")}
              checked={permissionsForm.allowDocumentsUpload}
              onChange={(v) =>
                setPermissionsForm({ ...permissionsForm, allowDocumentsUpload: v })
              }
            />
            <div className="pt-3">
              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 type-meta leading-relaxed text-slate-500">
                {t("profile_perm_vault_note")}
              </div>
            </div>
          </PermissionSection>
        </div>

        {/* Clean Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="type-meta text-slate-500">{t("profile_perm_apply_note")}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            {permissionsDirty && (
              <Button
                type="button"
                variant="outline"
                disabled={savingPermissions}
                onClick={resetPermissions}
                className="w-full sm:w-auto"
                data-testid="reset-permissions-btn"
              >
                {t("reset")}
              </Button>
            )}
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={savingPermissions}
              className="w-full sm:w-auto"
              data-testid="save-permissions-btn"
            >
              {savingPermissions ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                t("save_settings")
              )}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
