"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Lock, Unlock, Loader2 } from "lucide-react";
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
  } = state;

  if (isViewingStudent || !isAdmin) return null;

  return (
    <Card className="space-y-5 p-4 sm:p-6" data-testid="admin-permissions-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("profile_edit_permissions")}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">{t("profile_permissions_desc")}</p>
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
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

      <form onSubmit={submitPermissions} className="space-y-4">
        {/* Category 1: Personal Info */}
        <PermissionSection title={t("personal_info")}>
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
        <PermissionSection title={t("academic_info")}>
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
        <PermissionSection title={t("residence_info")}>
          <PermissionRow
            title={t("residence_status")}
            description={t("profile_perm_residence_status_desc")}
            checked={permissionsForm.allowResidenceStatus}
            onChange={(v) => setPermissionsForm({ ...permissionsForm, allowResidenceStatus: v })}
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
        <PermissionSection title={t("profile_perm_documents_section")}>
          <PermissionRow
            title={t("profile_perm_documents_title")}
            description={t("profile_perm_documents_desc")}
            checked={permissionsForm.allowDocumentsUpload}
            onChange={(v) => setPermissionsForm({ ...permissionsForm, allowDocumentsUpload: v })}
          />
        </PermissionSection>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="pillPrimary"
            disabled={savingPermissions}
            className="w-full sm:w-auto"
            data-testid="save-permissions-btn"
          >
            {savingPermissions ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              t("save_settings")
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}
