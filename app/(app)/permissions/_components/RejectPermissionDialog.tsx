"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ArrowRight, Loader2, X } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function RejectPermissionDialog({ state }: { state: PermissionsPageState }) {
  const {
    rejectTarget,
    setRejectTarget,
    t,
    rejectNote,
    setRejectNote,
    savingReject,
    handleConfirmReject,
  } = state;

  return (
    <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && !savingReject && setRejectTarget(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2 text-rose-600">
            <X className="h-5 w-5 shrink-0" />
            <DialogTitle className="text-rose-900">{t("reject_permission_title")}</DialogTitle>
          </div>
          {rejectTarget ? (
            <DialogDescription asChild>
              <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                <span>
                  {rejectTarget.user_name} ·{" "}
                  {rejectTarget.destination ||
                    rejectTarget.overnight_address ||
                    t(rejectTarget.permission_type)}
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <span>(</span>
                  <span dir="ltr">{rejectTarget.start_date}</span>
                  <ArrowRight className="h-3 w-3 rtl-flip" />
                  <span dir="ltr">{rejectTarget.end_date}</span>
                  <span>)</span>
                </span>
              </div>
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">
              {t("reject_permission_title")}
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">{t("rejection_reason_optional")}</Label>
            <Textarea
              rows={3}
              placeholder={t("rejection_placeholder")}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">{t("rejection_optional_hint")}</p>
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={savingReject}
            onClick={() => setRejectTarget(null)}
            className="w-full sm:w-auto"
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={savingReject}
            onClick={handleConfirmReject}
            className="w-full sm:w-auto"
            data-testid="confirm-reject-btn"
          >
            {savingReject ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{t("perm_rejecting")}</span>
              </>
            ) : (
              t("confirm_reject")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
