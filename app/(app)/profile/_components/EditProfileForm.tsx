"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfilePageState } from "../_lib/useProfilePage";
import { PersonalInfoFields } from "./PersonalInfoFields";
import { AcademicInfoFields } from "./AcademicInfoFields";
import { ResidenceInfoFields } from "./ResidenceInfoFields";

export function EditProfileForm({ state }: { state: ProfilePageState }) {
  const { submitProfileEdit, setEditModalOpen, t, savingProfile } = state;

  return (
    <form onSubmit={submitProfileEdit} className="space-y-4">
      {/* Only editable fields are rendered inside each section */}
      <PersonalInfoFields state={state} />
      <AcademicInfoFields state={state} />
      <ResidenceInfoFields state={state} />

      <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="submit"
          variant="pillPrimary"
          disabled={savingProfile}
          className="w-full sm:order-2 sm:w-auto"
        >
          {savingProfile ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            t("profile_save_changes")
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={savingProfile}
          onClick={() => setEditModalOpen(false)}
          className="w-full sm:order-1 sm:w-auto"
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
