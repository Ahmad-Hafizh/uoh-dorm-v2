"use client";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { PrintSettingsDialog } from "@/components/shared/PrintSettingsDialog";
import { normalizeUniversityId } from "@/lib/university-id";
import { useStudentsPage } from "./_lib/useStudentsPage";
import { StudentsHeader } from "./_components/StudentsHeader";
import { StudentsKpiRow } from "./_components/StudentsKpiRow";
import { StudentsBulkActionBar } from "./_components/StudentsBulkActionBar";
import { StudentsWorkspace } from "./_components/StudentsWorkspace";
import { ResidenceStatusDialog } from "./_components/ResidenceStatusDialog";
import { ProgramsDialog } from "./_components/ProgramsDialog";
import { ProgramFormDialog } from "./_components/ProgramFormDialog";
import { StudentsPageSkeleton } from "./_components/StudentsPageSkeleton";
import { StudentQuickViewDrawer } from "./_components/StudentQuickViewDrawer";
import { StudentTablePrintBuilder } from "./_components/print/StudentTablePrintBuilder";

export default function StudentsPage() {
  const state = useStudentsPage();
  if (!state.loaded) return <StudentsPageSkeleton />;

  const {
    rows,
    sorted,
    loadError,
    retrying,
    retryLoad,
    t,
    lang,
    isAdmin,
    canManageStudents,
    canExportStudents,
    canReadSensitive,
    canViewSchedule,
    canDormSettings,
    currentUserId,
    selectedIds,
    programs,
    systemSettings,
    setSystemSettings,
    printBuilderOpen,
    setPrintBuilderOpen,
    printSettingsOpen,
    setPrintSettingsOpen,
    printBuilderScope,
    quickViewStudent,
    setQuickViewStudentId,
    getProgramDisplay,
    openEdit,
    handleCopySinglePhone,
    confirmTarget,
    setConfirmTarget,
    confirmLoading,
    executeConfirmDelete,
    resetPasswordTarget,
    setResetPasswordTarget,
    resettingPassword,
    openResetPassword,
    executeResetPassword,
  } = state;

  const resetTargetName = resetPasswordTarget
    ? (lang === "ar"
        ? resetPasswordTarget.arabicName ||
          resetPasswordTarget.englishName ||
          resetPasswordTarget.full_name
        : resetPasswordTarget.englishName ||
          resetPasswordTarget.arabicName ||
          resetPasswordTarget.full_name) || ""
    : "";
  const resetTargetUid = resetPasswordTarget?.universityId
    ? normalizeUniversityId(String(resetPasswordTarget.universityId))
    : "—";

  const confirmTitle =
    confirmTarget?.kind === "program"
      ? t("students_delete_program_title")
      : t("students_delete_title");

  const confirmDescription =
    confirmTarget?.kind === "program"
      ? t("students_delete_program_desc").replace(
          "{name}",
          (lang === "ar"
            ? confirmTarget.program.nameAr || confirmTarget.program.nameEn
            : confirmTarget.program.nameEn || confirmTarget.program.nameAr) || "",
        )
      : confirmTarget?.kind === "student"
        ? t("students_delete_desc")
            .replace(
              "{name}",
              (lang === "ar"
                ? confirmTarget.student.arabicName ||
                  confirmTarget.student.englishName ||
                  confirmTarget.student.full_name
                : confirmTarget.student.englishName ||
                  confirmTarget.student.arabicName ||
                  confirmTarget.student.full_name) || "",
            )
            .replace("{id}", String(confirmTarget.student.universityId || ""))
        : "";

  return (
    <>
      <div className="w-full space-y-5 print:hidden" data-testid="students-page">
        <StudentsHeader state={state} />

        {loadError ? (
          <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
        ) : (
          <>
            {/* 4 Interactive Minimal White KPI Cards */}
            <StudentsKpiRow state={state} />

            {/* Sticky Bulk Actions Bar (shown when rows are selected) */}
            <StudentsBulkActionBar state={state} />

            {/* Unified Workspace Card: Toolbar + Responsive Table + Pagination */}
            <StudentsWorkspace state={state} />
          </>
        )}

        {/* Quick Residence Status Change Modal */}
        <ResidenceStatusDialog state={state} />

        {/* Manage Study Programs Modal (Admin only) */}
        <ProgramsDialog state={state} />

        {/* Add / Edit Single Program Sub-Dialog */}
        <ProgramFormDialog state={state} />

        {/* In-app Delete Confirmation Popup */}
        <ConfirmDialog
          open={!!confirmTarget}
          onOpenChange={(open) => !open && setConfirmTarget(null)}
          title={confirmTitle}
          description={confirmDescription}
          confirmLabel={t("delete")}
          cancelLabel={t("cancel")}
          loading={confirmLoading}
          onConfirm={executeConfirmDelete}
        />

        {/* Admin-only Reset Student Password Confirmation Popup */}
        {isAdmin && (
          <ConfirmDialog
            open={!!resetPasswordTarget}
            onOpenChange={(open) => !open && setResetPasswordTarget(null)}
            title={t("reset_student_password_title")}
            description={
              resetPasswordTarget ? (
                <div className="space-y-2.5 text-start">
                  <p className="text-slate-700 font-medium">
                    {t("reset_student_password_intro")
                      .replace("{name}", resetTargetName)
                      .replace("{id}", resetTargetUid)}
                  </p>
                  <ol className="list-decimal ps-5 space-y-1 text-xs text-slate-600">
                    <li>
                      {t("reset_student_password_conseq_1").replace("{id}", resetTargetUid)}
                    </li>
                    <li>{t("reset_student_password_conseq_2")}</li>
                    <li>{t("reset_student_password_conseq_3")}</li>
                  </ol>
                </div>
              ) : undefined
            }
            confirmLabel={t("reset_student_password_confirm")}
            cancelLabel={t("cancel")}
            variant="destructive"
            loading={resettingPassword}
            onConfirm={executeResetPassword}
          />
        )}
      </div>

      {/* Student Table & Print Builder (`students:export`) */}
      {canExportStudents && (
        <StudentTablePrintBuilder
          open={printBuilderOpen}
          onOpenChange={setPrintBuilderOpen}
          allStudents={rows}
          filteredStudents={sorted}
          selectedIds={selectedIds}
          programs={programs}
          systemSettings={systemSettings}
          initialScope={printBuilderScope}
        />
      )}

      {/* Inline Global Print Settings Modal (`settings:dorm_manage`) */}
      {canDormSettings && printSettingsOpen && (
        <PrintSettingsDialog
          open={printSettingsOpen}
          onOpenChange={setPrintSettingsOpen}
          initialSettings={systemSettings}
          onSaved={(updated) => setSystemSettings((prev) => ({ ...prev, ...updated }))}
        />
      )}

      {/* Student Quick-View Side Drawer (Desktop) / Bottom Sheet (Mobile) */}
      <StudentQuickViewDrawer
        student={quickViewStudent}
        open={Boolean(quickViewStudent)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setQuickViewStudentId(null);
        }}
        getProgramDisplay={getProgramDisplay}
        onEdit={(student) => openEdit(student)}
        onCopyPhone={handleCopySinglePhone}
        isAdmin={isAdmin}
        canManage={
          canManageStudents &&
          Boolean(quickViewStudent && (isAdmin || quickViewStudent.id !== currentUserId))
        }
        canReadSensitive={canReadSensitive}
        canViewSchedule={canViewSchedule}
        onResetPassword={openResetPassword}
      />
    </>
  );
}
