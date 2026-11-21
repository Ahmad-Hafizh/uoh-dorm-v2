"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    lang,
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
    <Card className="p-4 border-slate-200 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={
              lang === "ar"
                ? "بحث برقم التذكرة، العنوان، الطالب..."
                : "Search ticket #, title, student..."
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9 text-xs"
          />
        </div>

        {/* Status Filter */}
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="text-xs bg-white">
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
          <SelectTrigger className="text-xs bg-white">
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
          <SelectTrigger className="text-xs bg-white">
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
        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
          <span className="text-xs text-muted-foreground">
            {filteredRows.length} {t("tickets").toLowerCase()}
          </span>
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
            <Button
              variant={viewMode === "table" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("table")}
              className="h-7 text-xs px-2.5 gap-1.5"
            >
              <List className="h-3.5 w-3.5" />
              {lang === "ar" ? "جدول" : "Table"}
            </Button>
            <Button
              variant={viewMode === "kanban" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("kanban")}
              className="h-7 text-xs px-2.5 gap-1.5"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {lang === "ar" ? "لوحة كانبان" : "Kanban"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
