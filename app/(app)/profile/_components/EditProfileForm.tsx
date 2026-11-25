"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { ProfilePageState } from "../_lib/useProfilePage";
import { PersonalInfoFields } from "./PersonalInfoFields";
import { AcademicInfoFields } from "./AcademicInfoFields";
import { ResidenceInfoFields } from "./ResidenceInfoFields";

export function EditProfileForm({ state }: { state: ProfilePageState }) {
  const { submitProfileEdit, lang, setEditModalOpen, t, savingProfile } = state;
  return (
    <form onSubmit={submitProfileEdit} className="space-y-5 pt-2">
      {/* Only editable fields are rendered inside each section */}
      <PersonalInfoFields state={state} />
      <AcademicInfoFields state={state} />
      <ResidenceInfoFields state={state} />

      <DialogFooter className="pt-3 border-t border-slate-100">
        <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={savingProfile}>
          {savingProfile ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : lang === "ar" ? (
            "حفظ التعديلات"
          ) : (
            t("save")
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
