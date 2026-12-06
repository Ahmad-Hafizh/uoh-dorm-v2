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
  const { t, canEditField, editForm, setEditForm } = state;

  const showStatus = canEditField("allowResidenceStatus");
  const showRoom = editForm.residenceStatus === "INSIDE_SAKAN" && canEditField("allowRoomNumber");
  const showAddress = editForm.residenceStatus === "OUTSIDE_SAKAN" && canEditField("allowAddress");

  if (!showStatus && !showRoom && !showAddress) return null;

  return (
    <div className="space-y-3">
      <h4 className="border-b border-slate-100 pb-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
        {t("residence_info")}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        {showStatus && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs font-medium text-slate-700">{t("residence_status")}</Label>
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
                <SelectItem value="INSIDE_SAKAN">{t("inside_sakan")}</SelectItem>
                <SelectItem value="OUTSIDE_SAKAN">{t("outside_sakan")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {showRoom && (
          <div className="sm:col-span-2">
            <EditField
              label={t("room_number")}
              dir="ltr"
              value={editForm.roomNumber}
              onChange={(v) => setEditForm({ ...editForm, roomNumber: v })}
            />
          </div>
        )}

        {showAddress && (
          <div className="sm:col-span-2">
            <EditField
              label={t("residence_address")}
              value={editForm.address}
              onChange={(v) => setEditForm({ ...editForm, address: v })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
