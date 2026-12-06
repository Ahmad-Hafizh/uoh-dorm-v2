"use client";

import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, LayoutGrid, List } from "lucide-react";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

export function ComplaintsFilters({ state }: { state: ComplaintsPageState }) {
  const {
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    t,
    priorityFilter,
    setPriorityFilter,
    categoryFilter,
    setCategoryFilter,
    categories,
    isStaff,
    filteredRows,
    viewMode,
    setViewMode,
  } = state;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {/* Search */}
        <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("complaints_search_placeholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-full bg-white border-slate-200 shadow-control ps-9"
          />
        </div>

        {/* Status Filter */}
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[165px] rounded-full bg-white border-slate-200 shadow-control">
            <SelectValue placeholder={t("all_statuses")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("all_statuses")}</SelectItem>
            <SelectItem value="PENDING">{t("status_pending")}</SelectItem>
            <SelectItem value="ASSIGNED">{t("status_assigned")}</SelectItem>
            <SelectItem value="IN_PROGRESS">{t("status_in_progress")}</SelectItem>
            <SelectItem value="RESOLVED">{t("status_resolved")}</SelectItem>
            <SelectItem value="REJECTED">{t("status_rejected")}</SelectItem>
          </SelectContent>
        </Select>

        {/* Priority Filter */}
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-full sm:w-[165px] rounded-full bg-white border-slate-200 shadow-control">
            <SelectValue placeholder={t("all_priorities")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("all_priorities")}</SelectItem>
            <SelectItem value="URGENT">{t("priority_urgent")}</SelectItem>
            <SelectItem value="HIGH">{t("priority_high")}</SelectItem>
            <SelectItem value="MEDIUM">{t("priority_medium")}</SelectItem>
            <SelectItem value="LOW">{t("priority_low")}</SelectItem>
          </SelectContent>
        </Select>

        {/* Category Filter */}
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-[165px] rounded-full bg-white border-slate-200 shadow-control">
            <SelectValue placeholder={t("all_categories")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("all_categories")}</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* View Toggle for Staff/Admin */}
      {isStaff && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground tabular-nums">
            {filteredRows.length} {t("tickets").toLowerCase()}
          </span>
          <Tabs
            value={viewMode}
            onValueChange={(v) => setViewMode(v as "table" | "kanban")}
            className="w-auto"
          >
            <TabsList variant="pill">
              <TabsTrigger value="table">
                <List className="h-3.5 w-3.5" />
                <span>{t("complaints_view_table")}</span>
              </TabsTrigger>
              <TabsTrigger value="kanban">
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>{t("complaints_view_kanban")}</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}
    </div>
  );
}
