"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import FileUpload from "@/components/shared/FileUpload";
import { CreditCard, Paperclip } from "lucide-react";
import { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";

export function NewRequestPassportFields({ state }: { state: NewDocumentRequestState }) {
  const { watchedRequestType, t, register, watch, setValue, watchedPassportFile } = state;
  return (
    <>
      {watchedRequestType === "update_passport" && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-primary font-semibold text-xs border-b border-slate-200 pb-2">
            <CreditCard className="h-4 w-4" />
            <span>{t("update_passport")}</span>
          </div>

          {/* 1. New Passport Number */}
          <div className="space-y-1.5">
            <Label>
              {t("new_passport_number")} <span className="text-red-500">*</span>
            </Label>
            <Input
              placeholder="e.g. A12345678"
              required
              {...register("new_passport_number", {
                required: watchedRequestType === "update_passport",
              })}
              data-testid="new-passport-number-input"
            />
          </div>

          {/* 2 & 3. Issue Date & Expiry Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>
                {t("date_of_issue")} <span className="text-red-500">*</span>
              </Label>
              <DatePicker
                value={watch("date_of_issue")}
                onChange={(d) => setValue("date_of_issue", d, { shouldValidate: true })}
                placeholder={t("date_of_issue")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                {t("date_of_expiry")} <span className="text-red-500">*</span>
              </Label>
              <DatePicker
                value={watch("date_of_expiry")}
                onChange={(d) => setValue("date_of_expiry", d, { shouldValidate: true })}
                placeholder={t("date_of_expiry")}
              />
            </div>
          </div>

          {/* 4. Issuing Office */}
          <div className="space-y-1.5">
            <Label>
              {t("issuing_office")} <span className="text-red-500">*</span>
            </Label>
            <Input
              placeholder="e.g. Jakarta, Riyadh, Cairo..."
              required
              {...register("issuing_office", {
                required: watchedRequestType === "update_passport",
              })}
              data-testid="passport-issuing-office-input"
            />
          </div>

          {/* 5. Passport File Upload */}
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" />
              {t("new_passport_file")} <span className="text-red-500">*</span>
            </Label>
            <FileUpload
              kind="passport"
              value={watchedPassportFile}
              onChange={(id: string | null) => setValue("passport_file", id)}
              label={t("new_passport_file")}
            />
          </div>
        </div>
      )}
    </>
  );
}
