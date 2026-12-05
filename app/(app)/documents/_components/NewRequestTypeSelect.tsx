"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";

export function NewRequestTypeSelect({ state }: { state: NewDocumentRequestState }) {
  const {
    t,
    watchedRequestType,
    setValue,
    availableDocumentTypes,
    studentResidencyType,
    hasActiveRequest,
    selectedDocTypeName,
  } = state;
  return (
    <div className="space-y-1.5">
      <Label>{t("request_type")}</Label>
      <Select value={watchedRequestType} onValueChange={(v) => setValue("request_type", v)}>
        <SelectTrigger data-testid="request-type-select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {availableDocumentTypes.map((c) => (
            <SelectItem key={c} value={c}>
              {c === "iqomah_renewal" && studentResidencyType === "STUDENT_VISA"
                ? t("doc_student_visa_renewal")
                : t(c)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Client-Side Active Duplicate Warning Alert */}
      {hasActiveRequest && (
        <Alert
          variant="warning"
          className="rounded-2xl border-amber-300 bg-amber-50 text-amber-900 mt-2"
          data-testid="active-request-alert"
        >
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertTitle className="font-semibold text-amber-900 text-xs">
            {t("active_request_exists")}
          </AlertTitle>
          <AlertDescription className="text-xs leading-relaxed text-amber-800 mt-1">
            {t("doc_active_request_type_desc").replace("{type}", selectedDocTypeName)}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
