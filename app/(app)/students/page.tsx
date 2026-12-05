"use client";

import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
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
    loadError,
    retrying,
    retryLoad,
    search,
    setSearch,
    tab,
    setTab,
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
    openNew,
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

  const hasActiveFilters = search.trim().length > 0 || tab !== "all";

  return (
    <>
      <div
        className="mx-auto max-w-[1400px] space-y-5 print:hidden"
        data-testid="students-page"
      >
        <StudentsHeader state={state} />

        {loadError ? (
          <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
        ) : (
          <>
            {/* Pill Search, Filter Tabs & Sort Toolbar */}
            <StudentsFilterTabs state={state} />

            {/* Sticky Bulk Actions Bar */}
            <StudentsBulkActionBar state={state} />

            {/* Students Data Table / Empty State */}
            {sorted.length === 0 ? (
              <EmptyState
                icon={Users}
                title={t("students_empty_title")}
                description={t("students_empty_desc")}
                action={
                  hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="pillSecondary"
                      onClick={() => {
                        setSearch("");
                        setTab("all");
                      }}
                    >
                      {t("clear_filters")}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="pillPrimary"
                      onClick={openNew}
                      className="gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t("add_student")}</span>
                    </Button>
                  )
                }
              />
            ) : (
              <Card className="overflow-hidden">
                <Table className="min-w-[820px]">
                  <StudentsTableHead state={state} />
                  <TableBody>
                    <StudentsTableRows state={state} />
                  </TableBody>
                </Table>
              </Card>
            )}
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
