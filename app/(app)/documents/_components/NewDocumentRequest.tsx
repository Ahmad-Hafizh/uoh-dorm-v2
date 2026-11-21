"use client";

import {
  Dialog,
  DialogContent,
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
  onSuccess,
  trigger,
}: NewDocumentRequestProps) {
  const state = useNewDocumentRequest({
    open,
    onOpenChange,
    rows: initialRows,
    studentProfile: initialProfile,
    systemSettings: initialSettings,
    onSuccess,
    trigger,
  });
  const { t } = state;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("new_document_request")}</DialogTitle>
        </DialogHeader>

        <NewDocumentRequestForm state={state} />
      </DialogContent>
    </Dialog>
  );
}
