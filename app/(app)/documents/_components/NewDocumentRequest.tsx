"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NewDocumentRequestProps } from "../_lib/newDocumentRequest";
import { useNewDocumentRequest } from "../_lib/useNewDocumentRequest";
import { NewDocumentRequestForm } from "./NewDocumentRequestForm";

export function NewDocumentRequest({
  open,
  onOpenChange,
  rows: initialRows,
  studentProfile: initialProfile,
  systemSettings: initialSettings,
  documentTypes,
  documentsContext,
  preselectedServiceCode,
  preselectedPrefill,
  onReloadContext,
  onSuccess,
  trigger,
}: NewDocumentRequestProps) {
  const state = useNewDocumentRequest({
    open,
    onOpenChange,
    rows: initialRows,
    studentProfile: initialProfile,
    systemSettings: initialSettings,
    documentTypes,
    documentsContext,
    preselectedServiceCode,
    preselectedPrefill,
    onReloadContext,
    onSuccess,
    trigger,
  });
  const { t, step, postTicketSuccess } = state;

  return (
    <Dialog open={open} onOpenChange={state.onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent size={step === "PICKER" && !postTicketSuccess ? "xl" : "lg"}>
        <DialogHeader>
          <DialogTitle>
            {step === "PICKER" && !postTicketSuccess
              ? t("doc_hub_select_service")
              : t("new_document_request")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("doc_new_request_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <NewDocumentRequestForm state={state} />
      </DialogContent>
    </Dialog>
  );
}
