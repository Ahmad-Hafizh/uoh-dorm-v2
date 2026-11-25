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
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ResidenceStatus } from "../_lib/types";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function ResidenceStatusDialog({ state }: { state: StudentsPageState }) {
  const {
    residenceModalOpen,
    setResidenceModalOpen,
    lang,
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
    <Dialog open={residenceModalOpen} onOpenChange={setResidenceModalOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {lang === "ar" ? "تعديل حالة وعنوان السكن" : t("change_residence_status")}
          </DialogTitle>
        </DialogHeader>
        {selectedStudentForResidence && (
          <form onSubmit={saveResidenceStatus} className="space-y-4 pt-2">
            <div className="text-sm bg-slate-50 p-2.5 rounded-md border border-slate-100">
              <span className="text-muted-foreground text-xs">
                {lang === "ar" ? "الطالب: " : "Student: "}
              </span>
              <span className="font-semibold block text-slate-800">
                {selectedStudentForResidence.arabicName || selectedStudentForResidence.full_name}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {lang === "ar" ? "حالة السكن" : t("residence_status")}
              </Label>
              <Select
                value={residenceFormStatus}
                onValueChange={(v) => setResidenceFormStatus(v as ResidenceStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INSIDE_SAKAN">
                    {lang === "ar" ? "داخل السكن (Inside Dorm)" : t("inside_sakan")}
                  </SelectItem>
                  <SelectItem value="OUTSIDE_SAKAN">
                    {lang === "ar" ? "خارج السكن (Outside Dorm)" : t("outside_sakan")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {residenceFormStatus === "INSIDE_SAKAN" ? (
              <div className="space-y-1.5">
                <Label className="text-xs">{lang === "ar" ? "رقم الغرفة" : t("room_number")}</Label>
                <Input
                  required
                  value={residenceFormRoom}
                  onChange={(e) => setResidenceFormRoom(e.target.value)}
                  placeholder="مثال: 101"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label className="text-xs">
                  {lang === "ar" ? "عنوان السكن" : t("residence_address")}
                </Label>
                <Input
                  required
                  value={residenceFormAddress}
                  onChange={(e) => setResidenceFormAddress(e.target.value)}
                  placeholder="مثال: حي الزهور، حائل"
                />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResidenceModalOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={savingResidence}>
                {savingResidence ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
