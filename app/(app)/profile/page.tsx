"use client";

import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserCircle2, AlertTriangle, Pencil, ArrowRight, ArrowLeft } from "lucide-react";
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
  if (state.isViewingStudent && !state.profile) return <ProfilePageSkeleton />;
  const {
    queryId,
    profile,
    lang,
    t,
    router,
    isViewingStudent,
    academicStatus,
    editModalOpen,
    setEditModalOpen,
  } = state;
  return (
    <div className="space-y-6 max-w-3xl" data-testid="profile-page">
      {/* Banner when Admin/Staff is inspecting a student via queryId */}
      {queryId && profile && (
        <div className="flex items-center justify-between p-3.5 rounded-lg border border-primary/20 bg-primary/5 text-sm">
          <div className="flex items-center gap-2 text-primary font-medium">
            <UserCircle2 className="h-5 w-5" />
            <span>
              {lang === "ar" ? "معاينة ملف الطالب: " : t("viewing_student_profile") + ": "}
              <strong className="text-slate-900">
                {profile.arabicName || profile.englishName || profile.full_name}
              </strong>
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/profile")}
            className="text-xs h-8 text-primary hover:bg-primary/10 gap-1.5"
          >
            {lang === "ar" ? (
              <ArrowRight className="h-3.5 w-3.5" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5" />
            )}
            <span>{lang === "ar" ? "العودة إلى ملفي الشخصي" : t("back_to_my_profile")}</span>
          </Button>
        </div>
      )}

      {/* Page Header with Action Buttons */}
      <ProfileHeader state={state} />

      {/* Warning alert banner shown below header when student is ON_LEAVE */}
      {isViewingStudent && academicStatus === "ON_LEAVE" && (
        <Alert
          variant="warning"
          className="border-amber-300 bg-amber-50 text-amber-900 shadow-sm"
          data-testid="leave-warning-alert"
        >
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          <AlertTitle className="font-semibold text-amber-900">
            {lang === "ar" ? "تنبيه: الطالب في حالة إجازة / تأجيل" : t("leave_alert_title")}
          </AlertTitle>
          <AlertDescription className="text-xs sm:text-sm text-amber-800 mt-1">
            {lang === "ar"
              ? "الحالة الأكاديمية للطالب حالياً (مجاز / مؤجل). يرجى مراجعة إدارة السكن وشؤون الطلاب بشأن الإجراءات والخدمات السكنية."
              : t("leave_alert_desc")}
          </AlertDescription>
        </Alert>
      )}

      {/* Top Profile Card */}
      <AccountCard state={state} />

      {/* STUDENT PROFILE SECTION (Only shown for student or when admin/staff inspects student via queryId) */}
      <StudentDetails state={state} />

      {/* ADMIN PERMISSIONS SETTINGS PANEL (Rendered directly on Admin's own profile page) */}
      <ProfilePermissionsCard state={state} />

      {/* Admin/Staff Edit Account Modal Dialog */}
      <EditAccountDialog state={state} />

      {/* Edit Profile Modal Dialog (For student or when inspecting student) */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Pencil className="h-5 w-5 text-primary" />
              <span>{lang === "ar" ? "تعديل بيانات الملف الشخصي" : t("edit_profile")}</span>
            </DialogTitle>
          </DialogHeader>

          <EditProfileForm state={state} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
