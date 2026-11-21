"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { X } from "lucide-react";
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
    <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && setRejectTarget(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-red-600 mb-1">
            <X className="h-5 w-5" />
            <DialogTitle className="text-red-900">{t("reject_permission_title")}</DialogTitle>
          </div>
          {rejectTarget && (
            <p className="text-xs text-muted-foreground">
              {rejectTarget.user_name} ·{" "}
              {rejectTarget.destination ||
                rejectTarget.overnight_address ||
                t(rejectTarget.permission_type)}{" "}
              ({rejectTarget.start_date} → {rejectTarget.end_date})
            </p>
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
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={savingReject}
            onClick={handleConfirmReject}
            data-testid="confirm-reject-btn"
          >
            {savingReject ? "Rejecting..." : t("confirm_reject")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
