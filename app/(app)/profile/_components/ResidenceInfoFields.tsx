"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Lock } from "lucide-react";
import { ResidenceStatus } from "../_lib/types";
import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function ResidenceInfoFields({ state }: { state: ProfilePageState }) {
  const { lang, t, canEditField, editForm, setEditForm } = state;
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-primary border-b border-slate-100 pb-1">
        {lang === "ar" ? "معلومات السكن" : t("residence_info")}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">
              {lang === "ar" ? "حالة السكن" : t("residence_status")}
            </Label>
            {!canEditField("allowResidenceStatus") && (
              <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded flex items-center gap-1 font-normal">
                <Lock className="h-2.5 w-2.5" />
                {lang === "ar" ? "مغلق" : t("locked_by_admin")}
              </span>
            )}
          </div>
          <Select
            disabled={!canEditField("allowResidenceStatus")}
            value={editForm.residenceStatus}
            onValueChange={(v) =>
              setEditForm({ ...editForm, residenceStatus: v as ResidenceStatus })
            }
          >
            <SelectTrigger
              className={!canEditField("allowResidenceStatus") ? "bg-slate-50 opacity-75" : ""}
            >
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

        {editForm.residenceStatus === "INSIDE_SAKAN" ? (
          <div className="sm:col-span-2">
            <EditField
              label={lang === "ar" ? "رقم الغرفة" : t("room_number")}
              value={editForm.roomNumber}
              onChange={(v) => setEditForm({ ...editForm, roomNumber: v })}
              disabled={!canEditField("allowRoomNumber")}
              lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
            />
          </div>
        ) : (
          <div className="sm:col-span-2">
            <EditField
              label={lang === "ar" ? "عنوان السكن" : t("residence_address")}
              value={editForm.address}
              onChange={(v) => setEditForm({ ...editForm, address: v })}
              disabled={!canEditField("allowAddress")}
              lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
            />
          </div>
        )}
      </div>
    </div>
  );
}
