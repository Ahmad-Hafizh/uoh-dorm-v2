"use client";

import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PrintSettingsDialog } from "@/components/shared/PrintSettingsDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  FileText,
  CheckCircle2,
  FolderOpen,
  ClipboardList,
  Users,
  Layers,
  Plus,
} from "lucide-react";
import { useDocumentsPage } from "./_lib/useDocumentsPage";
import { DocumentsHeader } from "./_components/DocumentsHeader";
import { DocumentsFilters } from "./_components/DocumentsFilters";
import { DocumentsList } from "./_components/DocumentsList";
import { UpdateDocumentStatusDialog } from "./_components/UpdateDocumentStatusDialog";
import { PrintableDossier } from "./_components/PrintableDossier";
import { EditDocumentRequest } from "./_components/EditDocumentRequest";
import { DocumentsPageSkeleton } from "./_components/DocumentsPageSkeleton";
import { MyOfficialDocumentsCard } from "./_components/MyOfficialDocumentsCard";
import { StudentDocumentsDirectory } from "./_components/StudentDocumentsDirectory";
import { DocumentTypesTab } from "./_components/DocumentTypesTab";

export default function DocumentsPage() {
  const state = useDocumentsPage();
  if (!state.loaded) return <DocumentsPageSkeleton />;

  const {
    isStaff,
    loadError,
    retrying,
    retryLoad,
    studentTab,
    setStudentTab,
    staffTab,
    setStaffTab,
    studentsList,
    hasCompletedIqomahRenewal,
    t,
    filteredRows,
    openPrintSettings,
    setOpenPrintSettings,
    setSystemSettings,
    setOpenNew,
    docToEdit,
    setDocToEdit,
    docToCancel,
    setDocToCancel,
    cancelling,
    handleCancelDocument,
    studentProfile,
    systemSettings,
    load,
  } = state;

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="documents-page">
      {/* ── Notification Banner: Completed Iqomah Renewal (Student Side) ── */}
      {hasCompletedIqomahRenewal && (
        <Alert
          className="rounded-2xl border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 shadow-control print:hidden"
          data-testid="iqomah-renewed-alert"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <div className="flex-1 space-y-1">
            <AlertTitle className="font-bold text-emerald-900 text-xs">
              {t("iqomah_renewed_notification_title")}
            </AlertTitle>
            <AlertDescription className="text-xs text-emerald-800 leading-relaxed">
              {t("iqomah_renewed_notification_desc")}
            </AlertDescription>
            <div className="pt-1.5">
              <Button
                size="sm"
                variant="pillPrimary"
                onClick={() => setStudentTab("vault")}
                className="bg-emerald-700 hover:bg-emerald-800 text-white gap-1.5"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{t("doc_update_my_docs")}</span>
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {/* ── Page Header & Action Controls ──────────────────── */}
      <DocumentsHeader state={state} />

      {/* ── Error State (Initial Fetch Failed) ─────────────── */}
      {loadError ? (
        <ErrorState
          message={loadError}
          onRetry={retryLoad}
          retrying={retrying}
          className="print:hidden"
        />
      ) : !isStaff ? (
        /* ── Student View: Two-Tab Layout (My Documents | My Requests) ── */
        <Tabs
          value={studentTab}
          onValueChange={(v) => setStudentTab(v as "vault" | "requests")}
          className="space-y-4 print:hidden"
        >
          <TabsList variant="pill">
            <TabsTrigger value="vault" data-testid="tab-my-documents">
              <FolderOpen className="h-3.5 w-3.5" />
              <span>{t("my_documents")}</span>
            </TabsTrigger>
            <TabsTrigger value="requests" data-testid="tab-my-requests">
              <ClipboardList className="h-3.5 w-3.5" />
              <span>{t("doc_my_requests")}</span>
              <span className="text-[10px] rounded-full bg-slate-200/80 px-1.5 py-0.5 tabular-nums font-semibold text-slate-700">
                {filteredRows.length}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="vault" className="mt-0">
            <MyOfficialDocumentsCard state={state} />
          </TabsContent>

          <TabsContent value="requests" className="mt-0 space-y-4">
            <div className="grid gap-4">
              {filteredRows.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title={t("no_data")}
                  description={t("doc_empty_requests_student")}
                  action={
                    <Button
                      variant="pillPrimary"
                      onClick={() => setOpenNew(true)}
                      className="gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t("new_document_request")}</span>
                    </Button>
                  }
                />
              ) : (
                <DocumentsList state={state} />
              )}
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        /* ── Admin / Staff 3-Tab Workspace: Requests | Student Documents | Document Types ── */
        <Tabs
          value={staffTab}
          onValueChange={(v) => setStaffTab(v as "requests" | "students" | "types")}
          className="space-y-4 print:hidden"
        >
          <TabsList variant="pill">
            <TabsTrigger value="requests" data-testid="tab-staff-requests">
              <ClipboardList className="h-3.5 w-3.5" />
              <span>{t("doc_staff_tab_requests")}</span>
              <span className="text-[10px] rounded-full bg-slate-200/80 px-1.5 py-0.5 tabular-nums font-semibold text-slate-700">
                {filteredRows.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="students" data-testid="tab-staff-student-docs">
              <Users className="h-3.5 w-3.5" />
              <span>{t("doc_staff_tab_students")}</span>
              <span className="text-[10px] rounded-full bg-slate-200/80 px-1.5 py-0.5 tabular-nums font-semibold text-slate-700">
                {studentsList.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="types" data-testid="tab-staff-doc-types">
              <Layers className="h-3.5 w-3.5" />
              <span>{t("doc_staff_tab_types")}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="requests" className="mt-0 space-y-4">
            <DocumentsFilters state={state} />
            <div className="grid gap-4">
              {filteredRows.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title={t("no_data")}
                  description={t("doc_empty_requests_admin")}
                />
              ) : (
                <DocumentsList state={state} />
              )}
            </div>
          </TabsContent>

          <TabsContent value="students" className="mt-0">
            <StudentDocumentsDirectory state={state} />
          </TabsContent>

          <TabsContent value="types" className="mt-0">
            <DocumentTypesTab state={state} />
          </TabsContent>
        </Tabs>
      )}

      {/* ── Admin: Shared Global Print Settings Dialog ─────── */}
      {isStaff && openPrintSettings && (
        <PrintSettingsDialog
          open={openPrintSettings}
          onOpenChange={setOpenPrintSettings}
          initialSettings={systemSettings}
          onSaved={(updated) => setSystemSettings((prev) => ({ ...prev, ...updated }))}
        />
      )}

      {/* ── Staff/Admin Status Update Dialog ────────────────── */}
      <UpdateDocumentStatusDialog state={state} />

      {/* Student: Edit Pending Document Request Dialog */}
      <EditDocumentRequest
        open={!!docToEdit}
        onOpenChange={(open) => !open && setDocToEdit(null)}
        document={docToEdit}
        studentProfile={studentProfile}
        systemSettings={systemSettings}
        onSuccess={() => void load()}
      />

      {/* Student: Cancel Document Request Confirmation Dialog (Shared ConfirmDialog) */}
      <ConfirmDialog
        open={!!docToCancel}
        onOpenChange={(open) => !open && setDocToCancel(null)}
        title={t("confirm_cancel_request_title")}
        description={
          <div className="space-y-3">
            <p>{t("confirm_cancel_request_desc")}</p>
            {docToCancel && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1 text-slate-700">
                <div>
                  <span className="font-semibold">{t("request_type")}:</span>{" "}
                  {t(docToCancel.request_type)}
                </div>
                <div>
                  <span className="font-semibold">{t("created_at")}:</span>{" "}
                  <span dir="ltr" className="inline-block tabular-nums">
                    {new Date(docToCancel.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
            )}
          </div>
        }
        confirmLabel={t("confirm_cancel")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={cancelling}
        onConfirm={handleCancelDocument}
      />

      {/* ── Official A4 Printable Dossier Layout (@media print - Admin & Staff only) ── */}
      <PrintableDossier state={state} />
    </div>
  );
}
