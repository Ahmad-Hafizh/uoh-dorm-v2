"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { AlertCircle } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function CancelDocumentRequestDialog({ state }: { state: DocumentsPageState }) {
  const { docToCancel, setDocToCancel, t, cancelling, handleCancelDocument } = state;
  return (
    <Dialog open={!!docToCancel} onOpenChange={(open) => !open && setDocToCancel(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            <span>{t("confirm_cancel_request_title")}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="py-2 text-sm text-slate-600 leading-relaxed">
          {t("confirm_cancel_request_desc")}
          {docToCancel && (
            <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
              <div>
                <span className="font-semibold">{t("request_type")}:</span>{" "}
                {t(docToCancel.request_type)}
              </div>
              <div>
                <span className="font-semibold">{t("created_at")}:</span>{" "}
                {new Date(docToCancel.created_at).toLocaleString()}
              </div>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            disabled={cancelling}
            onClick={() => setDocToCancel(null)}
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={cancelling}
            onClick={handleCancelDocument}
            data-testid="confirm-cancel-doc-btn"
          >
            {cancelling ? t("updating") : t("confirm_cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
