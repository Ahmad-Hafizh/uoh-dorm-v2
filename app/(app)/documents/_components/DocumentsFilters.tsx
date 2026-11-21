"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, X } from "lucide-react";
import { ALL_TYPES, STATUSES } from "../_lib/constants";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentsFilters({ state }: { state: DocumentsPageState }) {
  const {
    isStaff,
    t,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    filterType,
    setFilterType,
  } = state;
  return (
    <>
      {isStaff && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 bg-white rounded-lg border border-slate-200 shadow-sm print:hidden">
          {/* Search input */}
          <div className="relative flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("search_documents_placeholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ps-9 h-9"
              data-testid="search-documents-input"
            />
          </div>

          {/* Filter dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status filter */}
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger
                className="w-[140px] sm:w-[150px] h-9 text-xs"
                data-testid="filter-status-select"
              >
                <SelectValue placeholder={t("filter_by_status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("all_statuses")}</SelectItem>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Request Type filter */}
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger
                className="w-[160px] sm:w-[170px] h-9 text-xs"
                data-testid="filter-type-select"
              >
                <SelectValue placeholder={t("filter_by_type")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("all_types")}</SelectItem>
                {ALL_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {t(type)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Reset filter button */}
            {(searchQuery || filterStatus !== "ALL" || filterType !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setFilterStatus("ALL");
                  setFilterType("ALL");
                }}
                className="h-9 px-2 text-xs text-muted-foreground"
                title="Reset filters"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
