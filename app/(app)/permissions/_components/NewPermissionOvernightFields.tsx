"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function NewPermissionOvernightFields({ state }: { state: PermissionsPageState }) {
  const { watchedType, t, register, errors } = state;
  return (
    <>
      {watchedType === "OVERNIGHT" && (
        <div className="space-y-4 rounded-lg bg-slate-50/70 p-3 border border-slate-200">
          <div className="space-y-1.5">
            <Label>
              {t("overnight_address")} <span className="text-red-500">*</span>
            </Label>
            <Input
              placeholder="e.g. Friend's Apartment, King Fahd Rd"
              {...register("overnight_address")}
            />
            {errors.overnight_address && (
              <p className="text-xs text-red-500">{errors.overnight_address.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>
              {t("emergency_contact")}{" "}
              <span className="text-muted-foreground font-normal text-xs">({t("optional")})</span>
            </Label>
            <Input
              placeholder="e.g. +966 5X XXX XXXX (Name / Relation)"
              {...register("emergency_contact")}
            />
          </div>
        </div>
      )}
    </>
  );
}
