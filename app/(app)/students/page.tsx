"use client";

import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PrintSettingsDialog } from "@/components/shared/PrintSettingsDialog";
import { normalizeUniversityId } from "@/lib/university-id";
import { useStudentsPage } from "./_lib/useStudentsPage";
import { StudentsHeader } from "./_components/StudentsHeader";
import { StudentsFilterTabs } from "./_components/StudentsFilterTabs";
import { StudentsBulkActionBar } from "./_components/StudentsBulkActionBar";
import { StudentsTableHead } from "./_components/StudentsTableHead";
import { StudentsTableRows } from "./_components/StudentsTableRows";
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
    t,
    lang,
    isAdmin,
    isAdminOrStaff,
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
        ? resetPasswordTarget.arabicName || resetPasswordTarget.englishName || resetPasswordTarget.full_name
        : resetPasswordTarget.englishName || resetPasswordTarget.arabicName || resetPasswordTarget.full_name) || ""
    : "";
  const resetTargetUid = resetPasswordTarget?.universityId
    ? normalizeUniversityId(String(resetPasswordTarget.universityId))
    : "—";

  const confirmTitle =
    confirmTarget?.kind === "program"
      ? lang === "ar"
        ? "حذف البرنامج الدراسي"
        : "Delete study program"
      : lang === "ar"
        ? "حذف الطالب"
        : "Delete student";

  const confirmDescription =
    confirmTarget?.kind === "program"
      ? lang === "ar"
        ? `هل أنت متأكد من حذف البرنامج "${confirmTarget.program.nameAr || confirmTarget.program.nameEn}"؟`
        : `Are you sure you want to delete "${confirmTarget.program.nameEn || confirmTarget.program.nameAr}"?`
      : confirmTarget?.kind === "student"
        ? lang === "ar"
          ? `سيتم حذف الطالب "${confirmTarget.student.arabicName || confirmTarget.student.englishName || confirmTarget.student.full_name}" (${confirmTarget.student.universityId || ""}) وحسابه نهائيًا. لا يمكن التراجع عن هذا الإجراء.`
          : `This will permanently delete "${confirmTarget.student.englishName || confirmTarget.student.arabicName || confirmTarget.student.full_name}" (${confirmTarget.student.universityId || ""}) and their account. This action cannot be undone.`
        : "";

  return (
    <>
      <div className="space-y-5 print:hidden" data-testid="students-page">
        <StudentsHeader state={state} />

        {/* Unified Search, Filter Tabs, Sort & Actions Toolbar */}
        <StudentsFilterTabs state={state} />

        {/* Sticky Bulk Actions Bar */}
        <StudentsBulkActionBar state={state} />

        {/* Students Data Table */}
        <Card className="rounded-xl border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <StudentsTableHead state={state} />
              <tbody>
                {sorted.length === 0 && (
                  <tr>
                    <td
                      colSpan={isAdminOrStaff ? 9 : 8}
                      className="px-4 py-14 text-center text-muted-foreground text-sm"
                    >
                      {t("no_data")}
                    </td>
                  </tr>
                )}
                <StudentsTableRows state={state} />
              </tbody>
            </table>
          </div>
        </Card>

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

      {/* Student Table & Print Builder (ADMIN & STAFF) */}
      {isAdminOrStaff && (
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

      {/* Inline Global Print Settings Modal (ADMIN & STAFF) */}
      {isAdminOrStaff && printSettingsOpen && (
        <PrintSettingsDialog
          open={printSettingsOpen}
          onOpenChange={setPrintSettingsOpen}
          initialSettings={systemSettings}
          onSaved={(updated) => setSystemSettings((prev) => ({ ...prev, ...updated }))}
        />
      )}

      {/* Student Quick-View Side Drawer */}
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
        onResetPassword={openResetPassword}
      />
    </>
  );
}
