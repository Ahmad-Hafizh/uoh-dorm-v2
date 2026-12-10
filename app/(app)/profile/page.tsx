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
import { UserCircle2, AlertTriangle, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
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
    isAdmin,
    isViewingStudent,
    academicStatus,
    editModalOpen,
    setEditModalOpen,
    savingProfile,
    loadError,
    retrying,
    retryLoad,
  } = state;

  const isAdminSettingsView = !isViewingStudent && isAdmin;

  return (
    <div
      className={cn(
        "mx-auto space-y-5",
        isAdminSettingsView ? "max-w-[940px]" : "max-w-[840px]",
      )}
      data-testid="profile-page"
    >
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

      {/* Minimal v2.1 Page Header with Primary Edit CTA */}
      <ProfileHeader state={state} />

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        <>
          {/* Warning alert banner shown below header when student is ON_LEAVE */}
          {isViewingStudent && profile && academicStatus === "ON_LEAVE" && (
            <Alert variant="warning" size="slim" data-testid="leave-warning-alert">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <AlertTitle className="type-label font-semibold text-amber-900">
                {t("leave_alert_title")}
              </AlertTitle>
              <AlertDescription className="type-meta text-amber-800">
                {t("leave_alert_desc")}
              </AlertDescription>
            </Alert>
          )}

          {/* Badge-Free Hero Identity Card */}
          <AccountCard state={state} />

          {/* Grouped Student Profile Cards (Personal, Academic & Housing, Security) */}
          <StudentDetails state={state} />

          {/* Admin 2x2 Student Self-Edit Permissions Panel */}
          <ProfilePermissionsCard state={state} />
        </>
      )}

      {/* Admin/Staff Edit Account Modal / Bottom Sheet */}
      <EditAccountDialog state={state} />

      {/* Edit Student Profile Modal / Bottom Sheet */}
      <Dialog
        open={editModalOpen}
        onOpenChange={(next) => {
          if (!savingProfile) setEditModalOpen(next);
        }}
      >
        <DialogContent size="lg" className="gap-4 sm:max-w-[640px]">
          <DialogHeader className="pe-8">
            <DialogTitle className="type-section-title font-bold text-slate-900">
              {t("edit_profile")}
            </DialogTitle>
            <DialogDescription className="type-meta text-slate-500">
              {t("profile_edit_dialog_desc")}
            </DialogDescription>
          </DialogHeader>

          <EditProfileForm state={state} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
