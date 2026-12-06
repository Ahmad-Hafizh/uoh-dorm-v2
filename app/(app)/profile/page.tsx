"use client";

import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { UserCircle2, AlertTriangle, Pencil, ArrowLeft } from "lucide-react";
import { ProfileProps } from "./_lib/types";
import { useProfilePage } from "./_lib/useProfilePage";
import { ProfileHeader } from "./_components/ProfileHeader";
import { AccountCard } from "./_components/AccountCard";
import { StudentDetails } from "./_components/StudentDetails";
import { ProfilePermissionsCard } from "./_components/ProfilePermissionsCard";
import { EditAccountDialog } from "./_components/EditAccountDialog";
import { EditProfileForm } from "./_components/EditProfileForm";
import { ProfilePageSkeleton } from "./_components/ProfilePageSkeleton";

export default function ProfilePage({ initialProfile }: ProfileProps = {}) {
  const state = useProfilePage({ initialProfile });
  if (state.isInitialLoading) return <ProfilePageSkeleton />;

  const {
    queryId,
    profile,
    t,
    backToMyProfile,
    isViewingStudent,
    academicStatus,
    editModalOpen,
    setEditModalOpen,
    loadError,
    retrying,
    retryLoad,
  } = state;

  return (
    <div className="mx-auto max-w-3xl space-y-5" data-testid="profile-page">
      {/* Banner when Admin/Staff is inspecting a student via queryId */}
      {queryId && (
        <Alert
          size="slim"
          className="border-primary/20 bg-primary/5 text-primary [&>svg]:text-primary"
        >
          <UserCircle2 className="h-4 w-4" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 font-medium text-primary">
              <span>{t("viewing_student_profile")}</span>
              {profile && (
                <>
                  <span>: </span>
                  <strong className="text-slate-900">
                    {profile.arabicName || profile.englishName || profile.full_name}
                  </strong>
                </>
              )}
            </div>
            <Button
              type="button"
              variant="pillSecondary"
              size="sm"
              onClick={backToMyProfile}
              className="w-full sm:w-auto gap-1.5 border-primary/20 text-primary hover:bg-primary/10 hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl-flip" />
              <span>{t("back_to_my_profile")}</span>
            </Button>
          </div>
        </Alert>
      )}

      {/* Page Header with Action Buttons */}
      <ProfileHeader state={state} />

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        <>
          {/* Warning alert banner shown below header when student is ON_LEAVE */}
          {isViewingStudent && profile && academicStatus === "ON_LEAVE" && (
            <Alert variant="warning" size="slim" data-testid="leave-warning-alert">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <AlertTitle className="text-xs font-semibold text-amber-900">
                {t("leave_alert_title")}
              </AlertTitle>
              <AlertDescription className="text-xs text-amber-800">
                {t("leave_alert_desc")}
              </AlertDescription>
            </Alert>
          )}

          {/* Top Profile Card */}
          <AccountCard state={state} />

          {/* STUDENT PROFILE SECTION (Only shown for student or when admin/staff inspects student via queryId) */}
          <StudentDetails state={state} />

          {/* ADMIN PERMISSIONS SETTINGS PANEL (Rendered directly on Admin's own profile page) */}
          <ProfilePermissionsCard state={state} />
        </>
      )}

      {/* Admin/Staff Edit Account Modal Dialog */}
      <EditAccountDialog state={state} />

      {/* Edit Profile Modal Dialog (For student or when inspecting student) */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Pencil className="h-4 w-4 text-primary shrink-0" />
              <span>{t("edit_profile")}</span>
            </DialogTitle>
            <DialogDescription>{t("profile_edit_dialog_desc")}</DialogDescription>
          </DialogHeader>

          <EditProfileForm state={state} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
