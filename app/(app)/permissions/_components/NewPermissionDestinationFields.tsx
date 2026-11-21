"use client";

import { Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function NewPermissionDestinationFields({ state }: { state: PermissionsPageState }) {
  const { watchedType, t, register, errors, control } = state;
  return (
    <>
      {watchedType === "OUT_OF_TOWN" && (
        <div className="space-y-4 rounded-lg bg-slate-50/70 p-3 border border-slate-200">
          <div className="space-y-1.5">
            <Label>
              {t("destination")} <span className="text-red-500">*</span>
            </Label>
            <Input placeholder="e.g. Riyadh, Jeddah, Medina" {...register("destination")} />
            {errors.destination && (
              <p className="text-xs text-red-500">{errors.destination.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>{t("transportation_mode")}</Label>
            <Controller
              control={control}
              name="transportation_mode"
              render={({ field }) => (
                <Select value={field.value || "bus"} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bus">{t("transport_bus")}</SelectItem>
                    <SelectItem value="train">{t("transport_train")}</SelectItem>
                    <SelectItem value="flight">{t("transport_flight")}</SelectItem>
                    <SelectItem value="car">{t("transport_car")}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      )}
    </>
  );
}
