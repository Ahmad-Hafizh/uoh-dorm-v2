"use client";

import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { ProfilePageState } from "../_lib/useProfilePage";

export function ProfileHeader({ state }: { state: ProfilePageState }) {
  const { t, isViewingStudent, openAccountModal, lang, openEditModal } = state;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("profile")}</h1>

      <div className="flex items-center gap-2">
        {/* Admin Edit Account Button (Admin/Staff only) */}
        {!isViewingStudent && (
          <Button
            variant="outline"
            size="sm"
            onClick={openAccountModal}
            className="gap-2"
            data-testid="edit-account-btn"
          >
            <Pencil className="h-4 w-4" />
            <span>{lang === "ar" ? "تعديل بيانات الحساب" : t("edit_account")}</span>
          </Button>
        )}

        {/* Edit Student Profile Button */}
        {isViewingStudent && (
          <Button
            onClick={openEditModal}
            size="sm"
            className="gap-2"
            data-testid="edit-profile-btn"
          >
            <Pencil className="h-4 w-4" />
            <span>{lang === "ar" ? "تعديل الملف الشخصي" : t("edit_profile")}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
