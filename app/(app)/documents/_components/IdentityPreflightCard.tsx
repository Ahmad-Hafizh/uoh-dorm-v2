"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Upload,
  UserCheck,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import FileUpload from "@/components/shared/FileUpload";
import { useI18n } from "@/context/I18nContext";
import { api, formatApiError } from "@/lib/api";
import type { DocumentsContextData } from "../_lib/types";
import type { StudentProfileData } from "../_lib/newDocumentRequest";

export interface IdentityPreflightCardProps {
  documentsContext: DocumentsContextData | null;
  studentProfile?: StudentProfileData | null;
  requiresIdentityVaultDocs: boolean;
  onReloadContext: () => Promise<void> | void;
}

export function IdentityPreflightCard({
  documentsContext,
  studentProfile,
  requiresIdentityVaultDocs,
  onReloadContext,
}: IdentityPreflightCardProps) {
  const { t } = useI18n();
  const [showQuickUpload, setShowQuickUpload] = useState(false);
  const [savingField, setSavingField] = useState<"passport" | "residency" | null>(null);

  const profile = documentsContext?.profile;
  const nameAr = profile?.nameAr || studentProfile?.arabicName || "—";
  const nameEn = profile?.nameEn || studentProfile?.englishName || studentProfile?.full_name || "—";
  const universityId =
    profile?.universityId || studentProfile?.universityId || studentProfile?.university_id || "—";
  const residencyNumber =
    documentsContext?.residencyNumber ||
    studentProfile?.residencyNumber ||
    studentProfile?.residency_number ||
    "—";
  const residencyType =
    documentsContext?.residencyType ??
    (residencyNumber.startsWith("2")
      ? "IQOMAH"
      : residencyNumber !== "—"
        ? "VISITOR"
        : "NONE");
  const nationality = profile?.nationality || studentProfile?.nationality || "—";
  const phone = profile?.phone || studentProfile?.phone || "—";

  const passportFileId =
    documentsContext?.vault.passport?.fileId || studentProfile?.passport_file_id || null;
  const residencyFileId =
    documentsContext?.vault.residency?.fileId ||
    studentProfile?.residency_file_id ||
    studentProfile?.iqomah_file_id ||
    null;

  const hasPassport = Boolean(passportFileId);
  const hasResidency = Boolean(residencyFileId);
  const hasMissingRequired = requiresIdentityVaultDocs && (!hasPassport || !hasResidency);

  const residencyTypeLabel =
    residencyType === "IQOMAH"
      ? t("doc_preflight_residency_iqomah")
      : residencyType === "VISITOR"
        ? t("doc_preflight_residency_visitor")
        : t("doc_preflight_residency_none");

  const handleQuickPatch = async (
    kind: "passport" | "residency",
    fileId: string | null,
  ) => {
    if (!fileId) return;
    setSavingField(kind);
    try {
      await api.patch(
        "/students/me",
        kind === "passport" ? { passport_file_id: fileId } : { residency_file_id: fileId },
      );
      toast.success(t("doc_doc_updated"));
      await onReloadContext();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingField(null);
    }
  };

  return (
    <div
      className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      data-testid="identity-preflight-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-primary">
            <UserCheck className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="type-label font-semibold text-slate-900 truncate">
              {t("doc_preflight_title")}
            </div>
            <div className="type-meta text-slate-500 truncate">{t("doc_preflight_subtitle")}</div>
          </div>
        </div>
        <Badge
          variant="outline"
          className="rounded-full bg-white text-slate-700 border-slate-200 type-badge shrink-0"
        >
          <CreditCard className="h-3 w-3 me-1 text-primary" />
          <span>{residencyTypeLabel}</span>
        </Badge>
      </div>

      {/* Auto-populated Identity Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
        <div className="col-span-2 sm:col-span-1 min-w-0">
          <div className="type-meta text-slate-500">{t("doc_preflight_name_ar")}</div>
          <div className="type-body font-semibold text-slate-900 truncate">{nameAr}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 min-w-0">
          <div className="type-meta text-slate-500">{t("doc_preflight_name_en")}</div>
          <div dir="ltr" className="type-body font-semibold text-slate-900 truncate text-start">
            {nameEn}
          </div>
        </div>
        <div className="min-w-0">
          <div className="type-meta text-slate-500">{t("university_id")}</div>
          <div
            dir="ltr"
            className="type-body font-semibold text-slate-900 tabular-nums text-start truncate"
          >
            {universityId}
          </div>
        </div>
        <div className="min-w-0">
          <div className="type-meta text-slate-500">{t("doc_dir_identity_no")}</div>
          <div
            dir="ltr"
            className="type-body font-semibold text-slate-900 tabular-nums text-start truncate"
          >
            {residencyNumber}
          </div>
        </div>
        <div className="min-w-0">
          <div className="type-meta text-slate-500">{t("nationality")}</div>
          <div className="type-body font-semibold text-slate-900 truncate">{nationality}</div>
        </div>
        <div className="min-w-0">
          <div className="type-meta text-slate-500">{t("phone")}</div>
          <div
            dir="ltr"
            className="type-body font-semibold text-slate-900 tabular-nums text-start truncate"
          >
            {phone}
          </div>
        </div>
      </div>

      {/* Vault Status Chips */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="type-meta font-medium text-slate-500 me-1">
          {t("doc_preflight_vault_status")}:
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 type-badge font-semibold border ${
            hasPassport
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {hasPassport ? (
            <CheckCircle2 className="h-3 w-3 shrink-0" />
          ) : (
            <AlertCircle className="h-3 w-3 shrink-0" />
          )}
          <span>
            {hasPassport ? t("doc_preflight_passport_ok") : t("doc_preflight_passport_missing")}
          </span>
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 type-badge font-semibold border ${
            hasResidency
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {hasResidency ? (
            <CheckCircle2 className="h-3 w-3 shrink-0" />
          ) : (
            <AlertCircle className="h-3 w-3 shrink-0" />
          )}
          <span>
            {hasResidency ? t("doc_preflight_residency_ok") : t("doc_preflight_residency_missing")}
          </span>
        </span>
      </div>

      {/* Blocking Missing Scans Alert + Quick Inline Vault Upload */}
      {hasMissingRequired && (
        <Alert
          variant="destructive"
          size="slim"
          className="space-y-2.5"
          data-testid="preflight-missing-docs-alert"
        >
          <AlertCircle className="h-4 w-4 text-rose-600" />
          <div className="space-y-2">
            <div>
              <AlertTitle className="type-label font-semibold text-rose-900">
                {t("doc_preflight_missing_title")}
              </AlertTitle>
              <AlertDescription className="type-meta text-rose-800 leading-relaxed">
                {t("doc_preflight_missing_desc")}
              </AlertDescription>
            </div>

            {!showQuickUpload && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setShowQuickUpload(true)}
                className="gap-1.5"
                data-testid="preflight-upload-missing-btn"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t("doc_preflight_upload_now")}</span>
              </Button>
            )}

            {showQuickUpload && (
              <div className="space-y-3 rounded-xl border border-rose-200 bg-white p-3 text-slate-900">
                <p className="type-meta text-slate-500">{t("doc_preflight_pdf_hint")}</p>
                {!hasPassport && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 type-label font-medium text-slate-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      <span>{t("passport_file")}</span>
                    </div>
                    <FileUpload
                      kind="passport"
                      value={passportFileId}
                      onChange={(fid) => void handleQuickPatch("passport", fid)}
                      label={t("upload_passport_now")}
                    />
                    {savingField === "passport" && (
                      <p className="type-meta text-primary">{t("updating")}</p>
                    )}
                  </div>
                )}
                {!hasResidency && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 type-label font-medium text-slate-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      <span>
                        {residencyType === "IQOMAH"
                          ? t("iqomah_file")
                          : residencyType === "VISITOR"
                            ? t("doc_student_visa_scan")
                            : t("doc_residency_scan_label")}
                      </span>
                    </div>
                    <FileUpload
                      kind="iqomah"
                      value={residencyFileId}
                      onChange={(fid) => void handleQuickPatch("residency", fid)}
                      label={
                        residencyType === "IQOMAH"
                          ? t("upload_iqomah_now")
                          : t("doc_upload_residency_now")
                      }
                    />
                    {savingField === "residency" && (
                      <p className="type-meta text-primary">{t("updating")}</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </Alert>
      )}
    </div>
  );
}
