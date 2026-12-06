"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DatePicker, DateRangePicker } from "@/components/ui/date-picker";
import { AlertCircle, Plane } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { AirportCombobox } from "./AirportCombobox";

export interface RequestTicketFieldsProps {
  requestType: string;
  destination: string;
  tripType: "one_way" | "round_trip";
  departureDate: string;
  returnDate: string;
  onDestinationChange: (val: string) => void;
  onTripTypeChange: (val: "one_way" | "round_trip") => void;
  onDepartureDateChange: (val: string) => void;
  onReturnDateChange: (val: string) => void;
  idPrefix: string;
  checkTicketWindow?: boolean;
  isTicketWindowOpen?: boolean;
  showAutoFileNote?: boolean;
  destinationError?: boolean;
  departureDateError?: boolean;
}

export function RequestTicketFields({
  requestType,
  destination,
  tripType,
  departureDate,
  returnDate,
  onDestinationChange,
  onTripTypeChange,
  onDepartureDateChange,
  onReturnDateChange,
  idPrefix,
  checkTicketWindow = false,
  isTicketWindowOpen = true,
  showAutoFileNote = false,
  destinationError = false,
  departureDateError = false,
}: RequestTicketFieldsProps) {
  const { t } = useI18n();
  if (requestType !== "return_ticket") return null;

  const todayISO = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      {checkTicketWindow && !isTicketWindowOpen ? (
        <Alert
          variant="warning"
          className="rounded-2xl border-amber-300 bg-amber-50 text-amber-900"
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
              dir="ltr"
              value="Hail (HAS)"
              disabled
              readOnly
              className="bg-slate-100 font-medium cursor-not-allowed text-slate-700 text-start"
              data-testid="ticket-origin-input"
            />
          </div>

          {/* Destination Combobox */}
          <div className="space-y-1.5">
            <Label>
              {t("destination")} <span className="text-rose-500">*</span>
            </Label>
            <AirportCombobox value={destination} onChange={onDestinationChange} />
            {destinationError && (
              <p className="text-xs text-rose-600">{t("select_destination")}</p>
            )}
          </div>

          {/* Trip Type */}
          <div className="space-y-2">
            <Label>{t("trip_type")}</Label>
            <RadioGroup
              value={tripType}
              onValueChange={(v) => onTripTypeChange(v as "one_way" | "round_trip")}
              className="flex flex-wrap items-center gap-6 pt-1"
              data-testid="trip-type-radio"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="round_trip" id={`${idPrefix}-trip-rt`} />
                <Label htmlFor={`${idPrefix}-trip-rt`} className="cursor-pointer font-normal text-sm">
                  {t("round_trip")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="one_way" id={`${idPrefix}-trip-ow`} />
                <Label htmlFor={`${idPrefix}-trip-ow`} className="cursor-pointer font-normal text-sm">
                  {t("one_way")}
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Conditional Rendering: Real-time Date Picker */}
          {tripType === "one_way" ? (
            <div className="space-y-1.5" data-testid="single-date-picker-wrapper">
              <Label>
                {t("departure_date")} <span className="text-rose-500">*</span>
              </Label>
              <DatePicker
                value={departureDate}
                onChange={onDepartureDateChange}
                minDate={todayISO}
                placeholder={t("departure_date")}
              />
              {departureDateError && (
                <p className="text-xs text-rose-600">
                  {t("doc_field_required").replace("{field}", t("departure_date"))}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5" data-testid="range-date-picker-wrapper">
              <Label>
                {t("departure_and_return_date")} <span className="text-rose-500">*</span>
              </Label>
              <DateRangePicker
                from={departureDate}
                to={returnDate}
                onChange={({ from, to }) => {
                  onDepartureDateChange(from);
                  onReturnDateChange(to);
                }}
                minDate={todayISO}
                placeholder={t("departure_and_return_date")}
              />
              {(!departureDate || !returnDate) && (
                <p className="text-[11px] text-muted-foreground">{t("doc_ticket_range_hint")}</p>
              )}
            </div>
          )}

          {showAutoFileNote && (
            <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
              {t("auto_file_reference_note")}
            </p>
          )}
        </>
      )}
    </div>
  );
}
