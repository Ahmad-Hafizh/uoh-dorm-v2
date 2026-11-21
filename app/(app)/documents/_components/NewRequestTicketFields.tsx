"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DatePicker, DateRangePicker } from "@/components/ui/date-picker";
import { AirportCombobox } from "./AirportCombobox";
import { AlertCircle, Plane } from "lucide-react";
import { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";

export function NewRequestTicketFields({ state }: { state: NewDocumentRequestState }) {
  const {
    watchedRequestType,
    currentSettings,
    t,
    watchedDestination,
    setValue,
    errors,
    watchedTripType,
    watchedDepartureDate,
    watchedReturnDate,
    lang,
  } = state;
  return (
    <>
      {watchedRequestType === "return_ticket" && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          {!currentSettings.is_ticket_window_open ? (
            <Alert
              variant="warning"
              className="border-amber-300 bg-amber-50 text-amber-900"
              data-testid="ticket-window-alert"
            >
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <AlertTitle className="font-semibold text-amber-900">
                {t("ticket_window_status")}
              </AlertTitle>
              <AlertDescription className="text-xs leading-relaxed text-amber-800 mt-1">
                {t("ticket_window_closed")}
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="flex items-center gap-2 text-primary font-semibold text-xs border-b border-slate-200 pb-2">
                <Plane className="h-4 w-4" />
                <span>{t("ticket_flight_details")}</span>
              </div>

              {/* Origin */}
              <div className="space-y-1.5">
                <Label>{t("origin")}</Label>
                <Input
                  value="Hail (HAS)"
                  disabled
                  readOnly
                  className="bg-slate-100 font-medium cursor-not-allowed text-slate-700"
                  data-testid="ticket-origin-input"
                />
              </div>

              {/* Destination Combobox */}
              <div className="space-y-1.5">
                <Label>
                  {t("destination")} <span className="text-red-500">*</span>
                </Label>
                <AirportCombobox
                  value={watchedDestination}
                  onChange={(val) => setValue("destination", val, { shouldValidate: true })}
                />
                {errors.destination && (
                  <p className="text-xs text-red-500">{t("select_destination")}</p>
                )}
              </div>

              {/* Trip Type */}
              <div className="space-y-2">
                <Label>{t("trip_type")}</Label>
                <RadioGroup
                  value={watchedTripType}
                  onValueChange={(v) => setValue("trip_type", v as "one_way" | "round_trip")}
                  className="flex items-center gap-6 pt-1"
                  data-testid="trip-type-radio"
                >
                  <div className="flex items-center space-x-2 space-x-reverse">
                    <RadioGroupItem value="round_trip" id="trip-rt-modal" />
                    <Label htmlFor="trip-rt-modal" className="cursor-pointer font-normal text-sm">
                      {t("round_trip")}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2 space-x-reverse">
                    <RadioGroupItem value="one_way" id="trip-ow-modal" />
                    <Label htmlFor="trip-ow-modal" className="cursor-pointer font-normal text-sm">
                      {t("one_way")}
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              {/* Conditional Rendering: Real-time Date Picker */}
              {watchedTripType === "one_way" ? (
                <div className="space-y-1.5" data-testid="single-date-picker-wrapper">
                  <Label>
                    {t("departure_date")} <span className="text-red-500">*</span>
                  </Label>
                  <DatePicker
                    value={watchedDepartureDate}
                    onChange={(d) => setValue("departure_date", d, { shouldValidate: true })}
                    minDate={new Date().toISOString().split("T")[0]}
                    placeholder={t("departure_date")}
                  />
                  {errors.departure_date && (
                    <p className="text-xs text-red-500">{t("departure_date")} required</p>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5" data-testid="range-date-picker-wrapper">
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
                  {(!watchedDepartureDate || !watchedReturnDate) && (
                    <p className="text-[11px] text-muted-foreground">
                      {lang === "ar"
                        ? "انقر لاختيار تاريخ المغادرة وتاريخ العودة معاً"
                        : "Click to select both departure and return dates on the calendar"}
                    </p>
                  )}
                </div>
              )}

              <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
                {t("auto_file_reference_note")}
              </p>
            </>
          )}
        </div>
      )}
    </>
  );
}
