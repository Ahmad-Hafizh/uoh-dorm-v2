"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { ProfilePageState } from "../_lib/useProfilePage";
import { PersonalInfoFields } from "./PersonalInfoFields";
import { AcademicInfoFields } from "./AcademicInfoFields";
import { ResidenceInfoFields } from "./ResidenceInfoFields";

export function EditProfileForm({ state }: { state: ProfilePageState }) {
  const { submitProfileEdit, setEditModalOpen, t, savingProfile } = state;

  return (
    <form onSubmit={submitProfileEdit} className="space-y-5 pt-2">
      {/* Only editable fields are rendered inside each section */}
      <PersonalInfoFields state={state} />
      <AcademicInfoFields state={state} />
      <ResidenceInfoFields state={state} />

      <DialogFooter className="border-t border-slate-100 pt-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setEditModalOpen(false)}
          className="w-full sm:w-auto"
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          variant="pillPrimary"
          disabled={savingProfile}
          className="w-full sm:w-auto"
        >
          {savingProfile ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            t("profile_save_changes")
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
