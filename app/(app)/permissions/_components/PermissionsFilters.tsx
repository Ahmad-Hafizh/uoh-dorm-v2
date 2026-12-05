"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search } from "lucide-react";
import { PERMISSION_TYPES, PERMISSION_STATUSES } from "../_lib/constants";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function PermissionsFilters({ state }: { state: PermissionsPageState }) {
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

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t("search_permissions_placeholder")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="rounded-full bg-white border-slate-200 shadow-control ps-9"
          data-testid="search-permissions-input"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-[170px] rounded-full bg-white border-slate-200 shadow-control">
            <SelectValue placeholder={t("filter_by_status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("all_statuses")}</SelectItem>
            {PERMISSION_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-full sm:w-[170px] rounded-full bg-white border-slate-200 shadow-control">
            <SelectValue placeholder={t("filter_by_type")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("all_types")}</SelectItem>
            {PERMISSION_TYPES.map((typeKey) => (
              <SelectItem key={typeKey} value={typeKey}>
                {t(typeKey)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
