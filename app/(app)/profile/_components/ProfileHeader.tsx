"use client";

import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfilePageState } from "../_lib/useProfilePage";

export function ProfileHeader({ state }: { state: ProfilePageState }) {
  const {
    t,
    isViewingStudent,
    profile,
    hasAnyEditableProfileField,
    openAccountModal,
    openEditModal,
    loadError,
  } = state;

  const canEditStudent = Boolean(isViewingStudent && profile && hasAnyEditableProfileField);
  const canEditAccount = !isViewingStudent;

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
      data-testid="profile-header"
    >
      <h1 className="type-page-title font-bold tracking-tight text-slate-900">
        {t("profile")}
      </h1>

      {!loadError && canEditAccount && (
        <Button
          type="button"
          variant="pillPrimary"
          onClick={openAccountModal}
          className="gap-1.5"
          data-testid="edit-account-btn"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span className="sm:hidden">{t("edit")}</span>
          <span className="hidden sm:inline">{t("edit_account")}</span>
        </Button>
      )}

      {!loadError && canEditStudent && (
        <Button
          type="button"
          variant="pillPrimary"
          onClick={openEditModal}
          className="gap-1.5"
          data-testid="edit-profile-btn"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span className="sm:hidden">{t("edit")}</span>
          <span className="hidden sm:inline">{t("edit_profile")}</span>
        </Button>
      )}
    </div>
  );
}
