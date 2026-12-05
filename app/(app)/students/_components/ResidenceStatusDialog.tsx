"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResidenceStatus } from "../_lib/types";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function ResidenceStatusDialog({ state }: { state: StudentsPageState }) {
  const {
    residenceModalOpen,
    setResidenceModalOpen,
    t,
    selectedStudentForResidence,
    saveResidenceStatus,
    residenceFormStatus,
    setResidenceFormStatus,
    residenceFormRoom,
    setResidenceFormRoom,
    residenceFormAddress,
    setResidenceFormAddress,
    savingResidence,
  } = state;

  return (
    <Dialog
      open={residenceModalOpen}
      onOpenChange={(next) => !savingResidence && setResidenceModalOpen(next)}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("change_residence_status")}</DialogTitle>
          <DialogDescription>{t("students_residence_dialog_desc")}</DialogDescription>
        </DialogHeader>
        {selectedStudentForResidence && (
          <form onSubmit={saveResidenceStatus} className="space-y-4 pt-2">
            <div className="rounded-2xl border border-border-subtle bg-slate-50/70 p-3 text-sm">
              <span className="text-slate-500 text-xs">{t("student")}:</span>
              <span className="font-semibold block text-slate-900 mt-0.5">
                {selectedStudentForResidence.arabicName || selectedStudentForResidence.full_name}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t("residence_status")}</Label>
              <Select
                value={residenceFormStatus}
                onValueChange={(v) => setResidenceFormStatus(v as ResidenceStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INSIDE_SAKAN">{t("inside_sakan")}</SelectItem>
                  <SelectItem value="OUTSIDE_SAKAN">{t("outside_sakan")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {residenceFormStatus === "INSIDE_SAKAN" ? (
              <div className="space-y-1.5">
                <Label className="text-xs">{t("room_number")}</Label>
                <Input
                  required
                  dir="ltr"
                  className="text-start tabular-nums"
                  value={residenceFormRoom}
                  onChange={(e) => setResidenceFormRoom(e.target.value)}
                  placeholder={t("students_room_placeholder")}
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label className="text-xs">{t("residence_address")}</Label>
                <Input
                  required
                  value={residenceFormAddress}
                  onChange={(e) => setResidenceFormAddress(e.target.value)}
                  placeholder={t("students_address_placeholder")}
                />
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="pillSecondary"
                onClick={() => setResidenceModalOpen(false)}
                disabled={savingResidence}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                variant="pillPrimary"
                disabled={savingResidence}
                className="w-full sm:w-auto gap-1.5"
              >
                {savingResidence && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
