"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DatePicker, DateRangePicker } from "@/components/ui/date-picker";
import { AirportCombobox } from "./AirportCombobox";
import { Plane } from "lucide-react";
import { DocumentRequestItem } from "../_lib/newDocumentRequest";
import { EditDocumentRequestState } from "../_lib/useEditDocumentRequest";

export function EditRequestTicketFields({
  state,
  watchedDestination,
  watchedTripType,
  watchedDepartureDate,
  watchedReturnDate,
  doc,
}: {
  state: EditDocumentRequestState;
  watchedDestination: string;
  watchedTripType: "one_way" | "round_trip";
  watchedDepartureDate: string;
  watchedReturnDate: string;
  doc: DocumentRequestItem;
}) {
  const { t, setValue } = state;
  return (
    <>
      {doc.request_type === "return_ticket" && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-primary font-semibold text-xs border-b border-slate-200 pb-2">
            <Plane className="h-4 w-4" />
            <span>{t("ticket_flight_details")}</span>
          </div>

          <div className="space-y-1.5">
            <Label>{t("origin")}</Label>
            <Input
              value="Hail (HAS)"
              disabled
              readOnly
              className="bg-slate-100 font-medium cursor-not-allowed text-slate-700"
            />
          </div>

          <div className="space-y-1.5">
            <Label>
              {t("destination")} <span className="text-red-500">*</span>
            </Label>
            <AirportCombobox
              value={watchedDestination}
              onChange={(val) => setValue("destination", val, { shouldValidate: true })}
            />
          </div>

          <div className="space-y-2">
            <Label>{t("trip_type")}</Label>
            <RadioGroup
              value={watchedTripType}
              onValueChange={(v) => setValue("trip_type", v as "one_way" | "round_trip")}
              className="flex items-center gap-6 pt-1"
            >
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="round_trip" id="edit-trip-rt" />
                <Label htmlFor="edit-trip-rt" className="cursor-pointer font-normal text-sm">
                  {t("round_trip")}
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="one_way" id="edit-trip-ow" />
                <Label htmlFor="edit-trip-ow" className="cursor-pointer font-normal text-sm">
                  {t("one_way")}
                </Label>
              </div>
            </RadioGroup>
          </div>

          {watchedTripType === "one_way" ? (
            <div className="space-y-1.5">
              <Label>
                {t("departure_date")} <span className="text-red-500">*</span>
              </Label>
              <DatePicker
                value={watchedDepartureDate}
                onChange={(d) => setValue("departure_date", d, { shouldValidate: true })}
                minDate={new Date().toISOString().split("T")[0]}
                placeholder={t("departure_date")}
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>
                {t("departure_and_return_date")} <span className="text-red-500">*</span>
              </Label>
              <DateRangePicker
                from={watchedDepartureDate}
                to={watchedReturnDate}
                onChange={({ from, to }) => {
                  setValue("departure_date", from, { shouldValidate: true });
                  setValue("return_date", to, { shouldValidate: true });
                }}
                minDate={new Date().toISOString().split("T")[0]}
                placeholder={t("departure_and_return_date")}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
