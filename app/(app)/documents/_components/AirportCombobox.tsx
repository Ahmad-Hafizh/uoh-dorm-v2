"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Plane, PlusCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AIRPORTS, searchAirports } from "../_lib/airports";
import { useI18n } from "@/context/I18nContext";

interface AirportComboboxProps {
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function AirportCombobox({
  value,
  onChange,
  disabled = false,
  className,
  id,
}: AirportComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const { t, lang } = useI18n();

  const selectedAirport = React.useMemo(() => {
    if (!value) return null;
    const upper = value.trim().toUpperCase();
    const codeMatch = upper.match(/^([A-Z]{3})(?:\s|-|$)/);
    if (codeMatch) {
      const code = codeMatch[1];
      const byCode = AIRPORTS.find(
        (a) => a.code === code || a.aliases?.some((al) => al.toUpperCase() === code),
      );
      if (byCode) return byCode;
    }
    return (
      AIRPORTS.find(
        (a) =>
          a.code === upper ||
          a.aliases?.some((al) => al.toUpperCase() === upper) ||
          upper.includes(`(${a.code})`) ||
          upper.startsWith(`${a.code} -`),
      ) || null
    );
  }, [value]);

  const filteredAirports = React.useMemo(() => searchAirports(query, 60), [query]);
  const trimmedQuery = query.trim();

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          shape="rounded"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between text-start font-normal min-h-10 sm:h-9 px-3 text-base sm:text-sm",
            !value && "text-muted-foreground",
            className,
          )}
          data-testid="airport-combobox-trigger"
        >
          <div className="flex items-center gap-2 min-w-0 truncate">
            <Plane className="h-4 w-4 shrink-0 text-primary opacity-70" />
            {selectedAirport ? (
              <span className="truncate flex items-center gap-1.5 min-w-0">
                <span dir="ltr" className="font-mono font-semibold tabular-nums shrink-0">
                  {selectedAirport.code}
                </span>
                <span className="shrink-0">·</span>
                <span className="truncate">
                  {lang === "ar"
                    ? `${selectedAirport.cityAr}، ${selectedAirport.countryAr}`
                    : `${selectedAirport.cityEn}, ${selectedAirport.countryEn}`}
                </span>
              </span>
            ) : (
              <span className="truncate">{value || t("select_destination")}</span>
            )}
          </div>
          <ChevronsUpDown className="ms-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[calc(100vw-3rem)] max-w-[440px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={t("search_destination")}
            data-testid="airport-search-input"
          />
          <CommandList className="max-h-72 overflow-y-auto" onWheel={(e) => e.stopPropagation()}>
            {filteredAirports.length === 0 && !trimmedQuery && (
              <CommandEmpty>{t("no_data")}</CommandEmpty>
            )}
            {filteredAirports.length > 0 && (
              <CommandGroup heading={t("destination")}>
                {filteredAirports.map((airport) => {
                  const isSelected = selectedAirport?.code === airport.code;
                  return (
                    <CommandItem
                      key={airport.code}
                      value={airport.code}
                      onSelect={() => {
                        const formatted = `${airport.code} - ${airport.cityEn}, ${airport.countryEn}`;
                        onChange(formatted);
                        setOpen(false);
                        setQuery("");
                      }}
                      data-testid={`airport-option-${airport.code}`}
                      className="flex items-center justify-between gap-2 cursor-pointer py-2 px-3"
                    >
                      <div className="flex flex-col min-w-0 pe-2">
                        <div className="flex items-center gap-1.5 font-medium text-sm min-w-0">
                          <span
                            dir="ltr"
                            className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-xs font-mono font-bold tabular-nums shrink-0"
                          >
                            {airport.code}
                          </span>
                          <span className="truncate">
                            {lang === "ar"
                              ? `${airport.cityAr}، ${airport.countryAr}`
                              : `${airport.cityEn}, ${airport.countryEn}`}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground truncate">
                          {lang === "ar"
                            ? `${airport.airportAr} · ${airport.cityEn}`
                            : `${airport.airportEn} · ${airport.cityAr}`}
                        </span>
                      </div>
                      <Check
                        className={cn(
                          "h-4 w-4 shrink-0 text-primary",
                          isSelected ? "opacity-100" : "opacity-0",
                        )}
                      />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
            {trimmedQuery.length >= 2 && (
              <CommandGroup heading={t("doc_airport_manual_heading")}>
                <CommandItem
                  value={`__custom__:${trimmedQuery}`}
                  onSelect={() => {
                    onChange(trimmedQuery);
                    setOpen(false);
                    setQuery("");
                  }}
                  data-testid="airport-option-custom"
                  className="flex items-center gap-2 cursor-pointer py-2 px-3 text-primary"
                >
                  <PlusCircle className="h-4 w-4 shrink-0" />
                  <span className="truncate text-sm">
                    {t("doc_airport_use_custom").replace("{query}", trimmedQuery)}
                  </span>
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
