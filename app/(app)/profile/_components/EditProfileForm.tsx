"use client";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { ProfilePageState } from "../_lib/useProfilePage";
import { PersonalInfoFields } from "./PersonalInfoFields";
import { AcademicInfoFields } from "./AcademicInfoFields";
import { ResidenceInfoFields } from "./ResidenceInfoFields";
import { DocumentsInfoFields } from "./DocumentsInfoFields";

export function EditProfileForm({ state }: { state: ProfilePageState }) {
  const { submitProfileEdit, isStudent, isAdmin, lang, setEditModalOpen, t, savingProfile } = state;
  return (
    <form onSubmit={submitProfileEdit} className="space-y-5 pt-2">
      {/* Notification hint for student */}
      {isStudent && !isAdmin && (
        <div className="text-xs text-muted-foreground bg-slate-50 border border-slate-100 rounded-md p-3 leading-relaxed">
          {lang === "ar"
            ? "ملاحظة: الحقول التي تحمل علامة القفل 🔒 يتم تحديد صلاحيات تعديلها من قبل إدارة السكن."
            : "Note: Fields marked with 🔒 are locked and can only be modified by Dormitory Administration."}
        </div>
      )}

      {/* Personal Information */}
      <PersonalInfoFields state={state} />

      {/* Academic Information */}
      <AcademicInfoFields state={state} />

      {/* Residence Information */}
      <ResidenceInfoFields state={state} />

      {/* Documents Information */}
      <DocumentsInfoFields state={state} />

      <DialogFooter className="pt-3 border-t border-slate-100">
        <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={savingProfile}>
          {savingProfile ? "…" : lang === "ar" ? "حفظ التعديلات" : t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
