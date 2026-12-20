"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DatePicker, DateRangePicker } from "@/components/ui/date-picker";
import { AlertCircle, AlertTriangle, Plane } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";
import { AirportCombobox } from "./AirportCombobox";
import { buildSuggestedItinerary, findAirportByValue } from "../_lib/requestHelpers";

export interface RequestTicketFieldsProps {
  requestType: string;
  destination: string;
  destinationCountry?: string;
  destinationAirportCode?: string;
  itinerary?: string;
  tripType: "one_way" | "round_trip";
  departureDate: string;
  returnDate: string;
  onDestinationChange: (val: string) => void;
  onDestinationCountryChange?: (val: string) => void;
  onDestinationAirportCodeChange?: (val: string) => void;
  onItineraryChange?: (val: string) => void;
  onTripTypeChange: (val: "one_way" | "round_trip") => void;
  onDepartureDateChange: (val: string) => void;
  onReturnDateChange: (val: string) => void;
  idPrefix: string;
  checkTicketWindow?: boolean;
  isTicketWindowOpen?: boolean;
  recentCompletedTickets?: number;
  showAutoFileNote?: boolean;
  destinationError?: boolean;
  departureDateError?: boolean;
}

export function RequestTicketFields({
  requestType,
  destination,
  destinationCountry = "",
  destinationAirportCode = "",
  itinerary = "",
  departureDate,
  returnDate,
  onDestinationChange,
  onDestinationCountryChange,
  onDestinationAirportCodeChange,
  onItineraryChange,
  onTripTypeChange,
  onDepartureDateChange,
  onReturnDateChange,
  idPrefix,
  checkTicketWindow = false,
  isTicketWindowOpen = true,
  recentCompletedTickets = 0,
  showAutoFileNote = false,
  destinationError = false,
  departureDateError = false,
}: RequestTicketFieldsProps) {
  const { t } = useI18n();
  const canonical = toCatalogServiceCode(requestType);
  if (canonical !== "RETURN_TICKET" && canonical !== "ONE_WAY_TICKET") return null;

  const isRoundTrip = canonical === "RETURN_TICKET";
  const todayISO = new Date().toISOString().split("T")[0];
  const matchedAirport = findAirportByValue(destination);
  const isManualDestination = Boolean(destination.trim()) && !matchedAirport;

  const handleSelectAirport = (formatted: string) => {
    onDestinationChange(formatted);
    onTripTypeChange(isRoundTrip ? "round_trip" : "one_way");
    const airport = findAirportByValue(formatted);
    if (airport) {
      onDestinationCountryChange?.(airport.countryEn);
      onDestinationAirportCodeChange?.(airport.code);
      const suggested = buildSuggestedItinerary(airport, canonical, formatted);
      if (suggested) {
        onItineraryChange?.(suggested);
      }
    } else {
      const iataMatch = formatted.trim().toUpperCase().match(/\b([A-Z]{3})\b/);
      if (iataMatch) {
        onDestinationAirportCodeChange?.(iataMatch[1]);
      }
      const suggested = buildSuggestedItinerary(null, canonical, formatted.trim());
      if (suggested) {
        onItineraryChange?.(suggested);
      }
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      {checkTicketWindow && !isTicketWindowOpen ? (
        <Alert
          variant="warning"
          size="slim"
          className="border-amber-300 bg-amber-50 text-amber-900"
          data-testid="ticket-window-alert"
        >
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <div>
            <AlertTitle className="font-semibold text-amber-900">
              {t("ticket_window_status")}
            </AlertTitle>
            <AlertDescription className="type-meta leading-relaxed text-amber-800 mt-1">
              {t("ticket_window_closed")}
            </AlertDescription>
          </div>
        </Alert>
      ) : (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <Plane className="h-4 w-4" />
            <span>
              {t(isRoundTrip ? "return_ticket" : "one_way_ticket")} · {t("ticket_flight_details")}
            </span>
          </div>

          {/* Non-blocking 12-month Ticket Eligibility Warning */}
          {recentCompletedTickets > 0 && (
            <Alert
              variant="warning"
              size="slim"
              className="border-amber-300 bg-amber-50 text-amber-900"
              data-testid={`${idPrefix}-recent-tickets-warning`}
            >
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <div>
                <AlertTitle className="font-semibold text-amber-900">
                  {t("doc_ticket_recent_warning_title")}
                </AlertTitle>
                <AlertDescription className="type-meta leading-relaxed text-amber-800 mt-0.5">
                  {t("doc_ticket_recent_warning_desc").replace(
                    "{count}",
                    String(recentCompletedTickets),
                  )}
                </AlertDescription>
              </div>
            </Alert>
          )}

          {/* Origin */}
          <div className="space-y-1.5">
            <Label>{t("origin")}</Label>
            <Input
              dir="ltr"
              value={t("ticket_origin_hail")}
              disabled
              readOnly
              className="bg-slate-100 font-medium cursor-not-allowed text-slate-700 text-start"
              data-testid="ticket-origin-input"
            />
          </div>

          {/* Destination Airport Combobox */}
          <div className="space-y-1.5">
            <Label>
              {t("destination")} <span className="text-rose-500">*</span>
            </Label>
            <AirportCombobox value={destination} onChange={handleSelectAirport} />
            {destinationError && (
              <p className="type-meta text-rose-600">{t("select_destination")}</p>
            )}
          </div>

          {/* Manual Destination Details (only when custom airport not in catalog) */}
          {isManualDestination && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-slate-200 bg-white p-3">
              <div className="space-y-1">
                <Label htmlFor={`${idPrefix}-manual-iata`} className="text-xs">
                  {t("doc_airport_iata_code")} <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id={`${idPrefix}-manual-iata`}
                  dir="ltr"
                  maxLength={3}
                  value={destinationAirportCode}
                  onChange={(e) =>
                    onDestinationAirportCodeChange?.(
                      e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase(),
                    )
                  }
                  placeholder="CGK"
                  className="font-mono uppercase text-start"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${idPrefix}-manual-country`} className="text-xs">
                  {t("doc_destination_country")} <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id={`${idPrefix}-manual-country`}
                  maxLength={120}
                  value={destinationCountry}
                  onChange={(e) => onDestinationCountryChange?.(e.target.value)}
                  placeholder={t("doc_destination_country_placeholder")}
                />
              </div>
            </div>
          )}

          {/* Editable Arabic Itinerary */}
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-ticket-itinerary`}>
              {t("doc_ticket_itinerary")} <span className="text-rose-500">*</span>
            </Label>
            <Input
              id={`${idPrefix}-ticket-itinerary`}
              dir="rtl"
              value={itinerary}
              onChange={(e) => onItineraryChange?.(e.target.value)}
              placeholder={
                isRoundTrip
                  ? t("ticket_itinerary_placeholder_round")
                  : t("ticket_itinerary_placeholder_one_way")
              }
              data-testid={`${idPrefix}-ticket-itinerary-input`}
            />
            <p className="type-meta text-slate-500">{t("doc_ticket_itinerary_hint")}</p>
          </div>

          {/* Date Picker(s) */}
          {!isRoundTrip ? (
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
                <p className="type-meta text-rose-600">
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
                <p className="type-meta text-slate-500">{t("doc_ticket_range_hint")}</p>
              )}
            </div>
          )}

          {showAutoFileNote && (
            <p className="type-meta text-slate-500 leading-relaxed pt-1">
              {t("auto_file_reference_note")}
            </p>
          )}
        </>
      )}
    </div>
  );
}
