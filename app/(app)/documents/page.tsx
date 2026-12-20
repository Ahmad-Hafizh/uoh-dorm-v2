"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PrintSettingsDialog } from "@/components/shared/PrintSettingsDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FolderOpen,
  Layers,
  Plane,
  Users,
} from "lucide-react";
import { getServiceMeta, toCatalogServiceCode } from "@/lib/documents/service-registry";
import { DocumentsHubProvider } from "./_lib/documentsHubContext";
import { useDocumentsPage } from "./_lib/useDocumentsPage";
import type { DocumentTypeItem } from "./_lib/types";
import { DocumentsHeader } from "./_components/DocumentsHeader";
import { DocumentsKpiRow } from "./_components/DocumentsKpiRow";
import { DocumentsRequestsWorkspace } from "./_components/DocumentsRequestsWorkspace";
import { DocumentReviewModal } from "./_components/DocumentReviewModal";
import { PrintableDossier } from "./_components/PrintableDossier";
import { PrintableStipendQmsForms } from "./_components/PrintableStipendQmsForms";
import { StipendQmsPrintDialog } from "./_components/StipendQmsPrintDialog";
import { EditDocumentRequest } from "./_components/EditDocumentRequest";
import { DocumentsPageSkeleton } from "./_components/DocumentsPageSkeleton";
import { MyOfficialDocumentsCard } from "./_components/MyOfficialDocumentsCard";
import { StudentDocumentsDirectory } from "./_components/StudentDocumentsDirectory";
import { DocumentTypesTab } from "./_components/DocumentTypesTab";
import { TravelCensusBanner } from "./_components/TravelCensusBanner";
import { TravelCensusTab } from "./_components/TravelCensusTab";

function DocumentsDeepLinkListener({
  loaded,
  contextLoaded,
  isStaff,
  documentTypes,
  openNewRequestWithCode,
}: {
  loaded: boolean;
  contextLoaded: boolean;
  isStaff: boolean;
  documentTypes: DocumentTypeItem[];
  openNewRequestWithCode: (code: string) => void;
}) {
  const searchParams = useSearchParams();
  const triggeredParamRef = useRef<string | null>(null);
  const requestParam = searchParams.get("request")?.trim() || "";

  useEffect(() => {
    if (!loaded || !contextLoaded || isStaff || !requestParam) return;
    if (triggeredParamRef.current === requestParam) return;

    const canonical = toCatalogServiceCode(requestParam);
    const matchedInCatalog = documentTypes.find(
      (dt) =>
        dt.active &&
        dt.canRequest &&
        (toCatalogServiceCode(dt.code) === canonical ||
          dt.code.toLowerCase() === requestParam.toLowerCase()),
    );
    const meta = getServiceMeta(requestParam);

    if (matchedInCatalog || meta) {
      triggeredParamRef.current = requestParam;
      openNewRequestWithCode(matchedInCatalog?.code ?? canonical);
    }
  }, [loaded, contextLoaded, isStaff, requestParam, documentTypes, openNewRequestWithCode]);

  return null;
}

export default function DocumentsPage() {
  const state = useDocumentsPage();
  const {
    loaded,
    isStaff,
    canReadDocs,
    canManageTravel,
    canDormSettings,
    loadError,
    retrying,
    retryLoad,
    studentTab,
    setStudentTab,
    staffTab,
    setStaffTab,
    studentsList,
    documentTypes,
    documentsContext,
    contextLoaded,
    reloadContext,
    preselectedServiceCode,
    preselectedPrefill,
    clearPreselectedService,
    openNewRequestWithCode,
    setAddStudentDocOpen,
    studentStats,
    hasCompletedIqomahRenewal,
    t,
    filteredRows,
    activeRequestsTotal,
    openPrintSettings,
    setOpenPrintSettings,
    setSystemSettings,
    docToEdit,
    setDocToEdit,
    docToCancel,
    setDocToCancel,
    cancelling,
    handleCancelDocument,
    studentProfile,
    systemSettings,
    load,
    kpiFilter,
    stipendQmsDialogDoc,
    setStipendQmsDialogDoc,
    stipendQmsPrintJob,
    handlePrintStipendQms,
  } = state;

  const [censusKpiSnapshot, setCensusKpiSnapshot] = useState<string | null>(null);
  const effectiveStaffTab =
    !canReadDocs && canManageTravel
      ? "census"
      : censusKpiSnapshot !== null && kpiFilter === censusKpiSnapshot
        ? "census"
        : staffTab;

  const hubContextValue = useMemo(
    () => ({
      documentTypes,
      documentsContext,
      reloadContext,
      preselectedServiceCode,
      preselectedPrefill,
      clearPreselectedService,
      openNewRequestWithCode,
      setAddStudentDocOpen,
    }),
    [
      documentTypes,
      documentsContext,
      reloadContext,
      preselectedServiceCode,
      preselectedPrefill,
      clearPreselectedService,
      openNewRequestWithCode,
      setAddStudentDocOpen,
    ],
  );

  if (!loaded) return <DocumentsPageSkeleton />;

  return (
    <DocumentsHubProvider value={hubContextValue}>
      <Suspense fallback={null}>
        <DocumentsDeepLinkListener
          loaded={loaded}
          contextLoaded={contextLoaded}
          isStaff={isStaff}
          documentTypes={documentTypes}
          openNewRequestWithCode={openNewRequestWithCode}
        />
      </Suspense>
      <div className="w-full space-y-5" data-testid="documents-page">
      {/* Page Header & Action Controls */}
      <DocumentsHeader state={state} />

      {/* Student Slim Banner: Completed Iqomah Renewal */}
      {hasCompletedIqomahRenewal && (
        <Alert
          className="rounded-2xl border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 shadow-control print:hidden"
          data-testid="iqomah-renewed-alert"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <div className="flex-1 space-y-0.5">
            <AlertTitle className="font-semibold text-emerald-900 type-label">
              {t("iqomah_renewed_notification_title")}
            </AlertTitle>
            <AlertDescription className="type-meta text-emerald-800 leading-relaxed">
              {t("iqomah_renewed_notification_desc")}
            </AlertDescription>
          </div>
        </Alert>
      )}

      {/* Error State (Initial Fetch Failed) */}
      {loadError ? (
        <ErrorState
          message={loadError}
          onRetry={retryLoad}
          retrying={retrying}
          className="print:hidden"
        />
      ) : !isStaff ? (
        /* Student View: Seasonal Travel Census Banner + Summary KPIs + Two-Tab Layout (My Documents | My Requests) */
        <div className="space-y-4 print:hidden">
          <TravelCensusBanner onRequestTicket={() => openNewRequestWithCode("RETURN_TICKET")} />

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <div className="min-w-0 flex flex-col justify-between rounded-card border border-border bg-white p-4 sm:p-5 shadow-card">
              <div className="flex items-center gap-2 min-w-0">
                <FolderOpen className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
                <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
                  {t("doc_kpi_student_vault")}
                </span>
              </div>
              <div className="mt-3 flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span
                  dir="ltr"
                  className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums"
                >
                  {studentStats.uploadedCore} / {studentStats.totalCore}
                </span>
                <span className="type-meta text-slate-500">
                  {studentStats.missingCore > 0
                    ? t("doc_kpi_missing_files").replace(
                        "{count}",
                        String(studentStats.missingCore),
                      )
                    : t("doc_kpi_all_uploaded")}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex flex-col justify-between rounded-card border border-border bg-white p-4 sm:p-5 shadow-card">
              <div className="flex items-center gap-2 min-w-0">
                <CreditCard className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
                <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
                  {t("doc_kpi_student_iqomah")}
                </span>
              </div>
              <div className="mt-3 flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span
                  dir="ltr"
                  className={`type-kpi font-bold tracking-tight tabular-nums ${
                    studentStats.iqomahDays !== null && studentStats.iqomahDays <= 30
                      ? studentStats.iqomahDays < 0
                        ? "text-rose-600"
                        : "text-amber-600"
                      : "text-slate-900"
                  }`}
                >
                  {studentStats.iqomahDays !== null
                    ? studentStats.iqomahDays < 0
                      ? t("expired")
                      : t("doc_dir_days_short").replace("{days}", String(studentStats.iqomahDays))
                    : "—"}
                </span>
                {(studentProfile?.residencyExpiry || studentProfile?.residency_expiry) && (
                  <span dir="ltr" className="type-meta text-slate-500 tabular-nums">
                    {String(
                      studentProfile?.residencyExpiry || studentProfile?.residency_expiry,
                    ).slice(0, 10)}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStudentTab("requests")}
              className="col-span-2 lg:col-span-1 flex flex-col justify-between rounded-card border border-border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ClipboardList className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
                <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
                  {t("doc_kpi_student_requests")}
                </span>
              </div>
              <div className="mt-3 type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
                {studentStats.activeRequests}
              </div>
            </button>
          </div>

          <Tabs
            value={studentTab}
            onValueChange={(v) => setStudentTab(v as "vault" | "requests")}
            className="space-y-4"
          >
            <TabsList variant="pill" className="w-full sm:w-auto">
              <TabsTrigger
                value="vault"
                data-testid="tab-my-documents"
                className="flex-1 sm:flex-initial"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{t("my_documents")}</span>
              </TabsTrigger>
              <TabsTrigger
                value="requests"
                data-testid="tab-my-requests"
                className="flex-1 sm:flex-initial"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>{t("doc_my_requests")}</span>
                <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 type-badge tabular-nums font-semibold text-slate-700">
                  {filteredRows.length}
                </span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="vault" className="mt-0">
              <MyOfficialDocumentsCard state={state} />
            </TabsContent>

            <TabsContent value="requests" className="mt-0">
              <DocumentsRequestsWorkspace state={state} />
            </TabsContent>
          </Tabs>
        </div>
      ) : (
        /* Admin / Staff v2.1 Operations Workspace: Scope-filtered KPIs & Tabs */
        <>
          {canReadDocs && <DocumentsKpiRow state={state} />}

          <Tabs
            value={effectiveStaffTab}
            onValueChange={(v) => {
              if (v === "census") {
                setCensusKpiSnapshot(kpiFilter);
              } else {
                setCensusKpiSnapshot(null);
                setStaffTab(v as "requests" | "students" | "types");
              }
            }}
            className="space-y-4 print:hidden"
          >
            <TabsList variant="pill" className="w-full sm:w-auto">
              {canReadDocs && (
                <TabsTrigger
                  value="requests"
                  data-testid="tab-staff-requests"
                  className="flex-1 sm:flex-initial"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>{t("doc_staff_tab_requests")}</span>
                  <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 type-badge tabular-nums font-semibold text-slate-700">
                    {activeRequestsTotal}
                  </span>
                </TabsTrigger>
              )}
              {canReadDocs && (
                <TabsTrigger
                  value="students"
                  data-testid="tab-staff-student-docs"
                  className="flex-1 sm:flex-initial"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{t("doc_staff_tab_students")}</span>
                  <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 type-badge tabular-nums font-semibold text-slate-700">
                    {studentsList.length}
                  </span>
                </TabsTrigger>
              )}
              {canReadDocs && (
                <TabsTrigger
                  value="types"
                  data-testid="tab-staff-doc-types"
                  className="flex-1 sm:flex-initial"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{t("doc_staff_tab_types")}</span>
                  {documentTypes.length > 0 && (
                    <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 type-badge tabular-nums font-semibold text-slate-700">
                      {documentTypes.length}
                    </span>
                  )}
                </TabsTrigger>
              )}
              {canManageTravel && (
                <TabsTrigger
                  value="census"
                  data-testid="tab-staff-travel-census"
                  className="flex-1 sm:flex-initial"
                >
                  <Plane className="h-3.5 w-3.5" />
                  <span>{t("census_tab_label")}</span>
                </TabsTrigger>
              )}
            </TabsList>

            {canReadDocs && (
              <TabsContent value="requests" className="mt-0">
                <DocumentsRequestsWorkspace state={state} />
              </TabsContent>
            )}

            {canReadDocs && (
              <TabsContent value="students" className="mt-0">
                <StudentDocumentsDirectory state={state} />
              </TabsContent>
            )}

            {canReadDocs && (
              <TabsContent value="types" className="mt-0">
                <DocumentTypesTab state={state} />
              </TabsContent>
            )}

            {canManageTravel && (
              <TabsContent value="census" className="mt-0">
                <TravelCensusTab />
              </TabsContent>
            )}
          </Tabs>
        </>
      )}

      {/* Admin: Shared Global Print Settings Dialog */}
      {(canDormSettings || isStaff) && openPrintSettings && (
        <PrintSettingsDialog
          open={openPrintSettings}
          onOpenChange={setOpenPrintSettings}
          initialSettings={systemSettings}
          onSaved={(updated) => setSystemSettings((prev) => ({ ...prev, ...updated }))}
        />
      )}

      {/* Staff / Admin Split Review & Dossier Modal */}
      {canReadDocs && <DocumentReviewModal state={state} />}

      {/* Student: Edit Pending Document Request Dialog */}
      <EditDocumentRequest
        open={!!docToEdit}
        onOpenChange={(open) => !open && setDocToEdit(null)}
        document={docToEdit}
        studentProfile={studentProfile}
        documentsContext={documentsContext}
        systemSettings={systemSettings}
        onSuccess={() => void load()}
      />

      {/* Student: Cancel Document Request Confirmation Dialog */}
      <ConfirmDialog
        open={!!docToCancel}
        onOpenChange={(open) => !open && setDocToCancel(null)}
        title={t("confirm_cancel_request_title")}
        description={
          <div className="space-y-3">
            <p>{t("confirm_cancel_request_desc")}</p>
            {docToCancel && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 type-meta space-y-1 text-slate-700">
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

      {/* Stipend QMS Print Options Dialog (HU-QMS-F-15/40 & HU-QMS-F-15/30) */}
      <StipendQmsPrintDialog
        open={!!stipendQmsDialogDoc}
        onOpenChange={(open) => !open && setStipendQmsDialogDoc(null)}
        request={stipendQmsDialogDoc}
        onConfirmPrint={handlePrintStipendQms}
      />

      {/* Official A4 Printable Dossier Layout (@media print - Admin & Staff only) */}
      <PrintableDossier state={state} />

      {/* Official A4 Printable Stipend QMS Forms (@media print - Staff/Admin & Request Owner) */}
      {stipendQmsPrintJob && (
        <PrintableStipendQmsForms
          request={stipendQmsPrintJob.doc}
          student={stipendQmsPrintJob.student}
          printSettings={systemSettings}
          variant={stipendQmsPrintJob.variant}
          includeHeaderFooter={stipendQmsPrintJob.includeHeaderFooter}
        />
      )}
    </div>
    </DocumentsHubProvider>
  );
}
