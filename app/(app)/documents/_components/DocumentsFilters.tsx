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

  if (!isStaff) return null;

  const hasFilters = Boolean(searchQuery || filterStatus !== "ALL" || filterType !== "ALL");

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center print:hidden">
      {/* Search input */}
      <div className="relative w-full sm:w-64 sm:flex-1">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder={t("search_documents_placeholder")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="ps-9 rounded-full bg-white border-slate-200 shadow-control"
          data-testid="search-documents-input"
        />
      </div>

      {/* Status filter */}
      <Select value={filterStatus} onValueChange={setFilterStatus}>
        <SelectTrigger
          className="w-full sm:w-[170px] rounded-full bg-white border-slate-200 shadow-control text-xs"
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
          className="w-full sm:w-[170px] rounded-full bg-white border-slate-200 shadow-control text-xs"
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
      {hasFilters && (
        <Button
          type="button"
          variant="pillSecondary"
          size="icon"
          onClick={() => {
            setSearchQuery("");
            setFilterStatus("ALL");
            setFilterType("ALL");
          }}
          className="text-slate-500 hover:text-slate-900 shrink-0"
          title={t("doc_reset_filters")}
          aria-label={t("doc_reset_filters")}
          data-testid="reset-document-filters-btn"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
