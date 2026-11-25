"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ResidenceStatus } from "../_lib/types";
import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function ResidenceInfoFields({ state }: { state: ProfilePageState }) {
  const { lang, t, canEditField, editForm, setEditForm } = state;

  const showStatus = canEditField("allowResidenceStatus");
  const showRoom = editForm.residenceStatus === "INSIDE_SAKAN" && canEditField("allowRoomNumber");
  const showAddress = editForm.residenceStatus === "OUTSIDE_SAKAN" && canEditField("allowAddress");

  if (!showStatus && !showRoom && !showAddress) return null;

  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-primary border-b border-slate-100 pb-1">
        {lang === "ar" ? "معلومات السكن" : t("residence_info")}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        {showStatus && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">
              {lang === "ar" ? "حالة السكن" : t("residence_status")}
            </Label>
            <Select
              value={editForm.residenceStatus}
              onValueChange={(v) =>
                setEditForm({ ...editForm, residenceStatus: v as ResidenceStatus })
              }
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
        )}

        {showRoom && (
          <div className="sm:col-span-2">
            <EditField
              label={lang === "ar" ? "رقم الغرفة" : t("room_number")}
              value={editForm.roomNumber}
              onChange={(v) => setEditForm({ ...editForm, roomNumber: v })}
            />
          </div>
        )}

        {showAddress && (
          <div className="sm:col-span-2">
            <EditField
              label={lang === "ar" ? "عنوان السكن" : t("residence_address")}
              value={editForm.address}
              onChange={(v) => setEditForm({ ...editForm, address: v })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
