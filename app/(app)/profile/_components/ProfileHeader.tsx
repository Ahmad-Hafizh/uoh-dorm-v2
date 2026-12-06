"use client";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Pencil } from "lucide-react";
import { ProfilePageState } from "../_lib/useProfilePage";

export function ProfileHeader({ state }: { state: ProfilePageState }) {
  const { t, isViewingStudent, openAccountModal, loadError } = state;

  return (
    <PageHeader
      title={t("profile")}
      subtitle={isViewingStudent ? t("profile_subtitle_student") : t("profile_subtitle_account")}
      actions={
        !isViewingStudent && !loadError ? (
          <Button
            type="button"
            variant="pillSecondary"
            onClick={openAccountModal}
            className="w-full sm:w-auto gap-1.5"
            data-testid="edit-account-btn"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{t("edit_account")}</span>
          </Button>
        ) : undefined
      }
    />
  );
}
