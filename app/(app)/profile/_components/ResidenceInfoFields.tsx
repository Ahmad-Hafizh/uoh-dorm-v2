"use client";

import { Check, Home, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { ResidenceStatus } from "../_lib/types";
import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function ResidenceInfoFields({ state }: { state: ProfilePageState }) {
  const { t, canEditField, editForm, setEditForm } = state;

  const showStatus = canEditField("allowResidenceStatus");
  const showRoom = editForm.residenceStatus === "INSIDE_SAKAN" && canEditField("allowRoomNumber");
  const showAddress = editForm.residenceStatus === "OUTSIDE_SAKAN" && canEditField("allowAddress");

  if (!showStatus && !showRoom && !showAddress) return null;

  const residenceOptions: {
    value: ResidenceStatus;
    title: string;
    description: string;
    icon: typeof Home;
  }[] = [
    {
      value: "INSIDE_SAKAN",
      title: t("inside_sakan"),
      description: t("profile_res_inside_desc"),
      icon: Home,
    },
    {
      value: "OUTSIDE_SAKAN",
      title: t("outside_sakan"),
      description: t("profile_res_outside_desc"),
      icon: MapPin,
    },
  ];

  return (
    <div className="space-y-3.5 rounded-2xl border border-border bg-slate-50/60 p-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {t("residence_info")}
      </div>

      {showStatus && (
        <div className="space-y-2">
          <div className="type-label font-semibold text-slate-700">{t("residence_status")}</div>
          <div
            role="radiogroup"
            aria-label={t("residence_status")}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            {residenceOptions.map((opt) => {
              const Icon = opt.icon;
              const selected = editForm.residenceStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setEditForm({ ...editForm, residenceStatus: opt.value })}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-blue-50/70 shadow-control"
                      : "border-slate-200 bg-white hover:border-slate-300",
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 type-body font-semibold text-slate-900">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          selected ? "text-primary" : "text-slate-500",
                        )}
                      />
                      <span>{opt.title}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors",
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-slate-300 bg-white",
                      )}
                    >
                      {selected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </div>
                  <span className="type-meta text-slate-500">{opt.description}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showRoom && (
        <EditField
          label={t("room_number")}
          dir="ltr"
          value={editForm.roomNumber}
          onChange={(v) => setEditForm({ ...editForm, roomNumber: v })}
        />
      )}

      {showAddress && (
        <EditField
          label={t("residence_address")}
          value={editForm.address}
          onChange={(v) => setEditForm({ ...editForm, address: v })}
        />
      )}
    </div>
  );
}
