"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FileText,
  CheckCircle2,
  Sliders,
  FolderOpen,
  ClipboardList,
  Users,
  Layers,
} from "lucide-react";
import { useDocumentsPage } from "./_lib/useDocumentsPage";
import { DocumentsHeader } from "./_components/DocumentsHeader";
import { DocumentsFilters } from "./_components/DocumentsFilters";
import { DocumentsList } from "./_components/DocumentsList";
import { PrintSettingsTabs } from "./_components/PrintSettingsTabs";
import { PrintSettingsFooter } from "./_components/PrintSettingsFooter";
import { UpdateDocumentStatusDialog } from "./_components/UpdateDocumentStatusDialog";
import { CancelDocumentRequestDialog } from "./_components/CancelDocumentRequestDialog";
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
    lang,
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
    docToEdit,
    setDocToEdit,
    studentProfile,
    systemSettings,
    load,
  } = state;
  const ar = lang === "ar";
  return (
    <div className="space-y-6" data-testid="documents-page">
      {/* ── Notification Banner: Completed Iqomah Renewal (Student Side) ── */}
      {hasCompletedIqomahRenewal && (
        <Alert
          className="border-emerald-300 bg-emerald-50 text-emerald-950 shadow-sm print:hidden"
          data-testid="iqomah-renewed-alert"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <div className="flex-1 space-y-1">
            <AlertTitle className="font-bold text-emerald-900">
              {t("iqomah_renewed_notification_title")}
            </AlertTitle>
            <AlertDescription className="text-xs text-emerald-800 leading-relaxed">
              {t("iqomah_renewed_notification_desc")}
            </AlertDescription>
            <div className="pt-1">
              <Button
                size="sm"
                variant="default"
                onClick={() => setStudentTab("vault")}
                className="bg-emerald-700 hover:bg-emerald-800 text-white gap-1.5 h-7 text-xs"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{ar ? "تحديث مستنداتي الآن" : "Update My Documents"}</span>
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {/* ── Page Header & Action Controls ──────────────────── */}
      <DocumentsHeader state={state} />

      {/* ── Student View: Two-Tab Layout (My Documents | My Requests) ── */}
      {!isStaff ? (
        <Tabs
          value={studentTab}
          onValueChange={(v) => setStudentTab(v as "vault" | "requests")}
          className="space-y-5 print:hidden"
        >
          <TabsList className="bg-slate-100/90 h-10 p-1 rounded-xl">
            <TabsTrigger
              value="vault"
              className="gap-2 px-4 rounded-lg text-xs font-medium"
              data-testid="tab-my-documents"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>{t("my_documents")}</span>
            </TabsTrigger>
            <TabsTrigger
              value="requests"
              className="gap-2 px-4 rounded-lg text-xs font-medium"
              data-testid="tab-my-requests"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>{ar ? "طلباتي" : "My Requests"}</span>
              <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
                {filteredRows.length}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="vault" className="mt-0">
            <MyOfficialDocumentsCard state={state} />
          </TabsContent>

          <TabsContent value="requests" className="mt-0 space-y-4">
            <div className="grid gap-4">
              {filteredRows.length === 0 && (
                <Card className="p-10 border-slate-200 text-center text-muted-foreground border-dashed">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  {t("no_data")}
                </Card>
              )}
              <DocumentsList state={state} />
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        /* ── Admin / Staff 3-Tab Workspace: Requests | Student Documents | Document Types ── */
        <Tabs
          value={staffTab}
          onValueChange={(v) => setStaffTab(v as "requests" | "students" | "types")}
          className="space-y-5 print:hidden"
        >
          <TabsList className="bg-slate-100/90 h-10 p-1 rounded-xl flex-wrap">
            <TabsTrigger
              value="requests"
              className="gap-2 px-4 rounded-lg text-xs font-medium"
              data-testid="tab-staff-requests"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>{ar ? "الطلبات" : "Requests"}</span>
              <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
                {filteredRows.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="students"
              className="gap-2 px-4 rounded-lg text-xs font-medium"
              data-testid="tab-staff-student-docs"
            >
              <Users className="h-3.5 w-3.5" />
              <span>{ar ? "مستندات الطلاب" : "Student Documents"}</span>
              <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
                {studentsList.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="types"
              className="gap-2 px-4 rounded-lg text-xs font-medium"
              data-testid="tab-staff-doc-types"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{ar ? "أنواع المستندات" : "Document Types"}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="requests" className="mt-0 space-y-4">
            <DocumentsFilters state={state} />
            <div className="grid gap-4">
              {filteredRows.length === 0 && (
                <Card className="p-10 border-slate-200 text-center text-muted-foreground border-dashed">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  {t("no_data")}
                </Card>
              )}
              <DocumentsList state={state} />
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

      {/* ── Admin: Print Settings Dialog ───────────────────── */}
      <Dialog open={openPrintSettings} onOpenChange={setOpenPrintSettings}>
        <DialogContent
          className="max-w-4xl max-h-[92vh] flex flex-col p-4 sm:p-6"
          data-testid="print-settings-dialog"
        >
          <DialogHeader className="shrink-0 pb-2">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Sliders className="h-5 w-5 text-primary" />
              <span>{t("print_settings")}</span>
            </DialogTitle>
          </DialogHeader>

          <PrintSettingsTabs state={state} />

          <PrintSettingsFooter state={state} />
        </DialogContent>
      </Dialog>

      {/* ── Staff/Admin Status Update Dialog ────────────────── */}
      <UpdateDocumentStatusDialog state={state} />

      {/* Student: Edit Pending Document Request Dialog */}
      <EditDocumentRequest
        open={!!docToEdit}
        onOpenChange={(open) => !open && setDocToEdit(null)}
        document={docToEdit}
        studentProfile={studentProfile}
        systemSettings={systemSettings}
        onSuccess={load}
      />

      {/* Student: Cancel Document Request Confirmation Dialog */}
      <CancelDocumentRequestDialog state={state} />

      {/* ── Official A4 Printable Dossier Layout (@media print - Admin & Staff only) ── */}
      <PrintableDossier state={state} />
    </div>
  );
}
