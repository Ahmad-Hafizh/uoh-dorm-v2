"use client";

import { Clock, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SortField, SortOrder } from "../_lib/types";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentsFilterTabs({ state }: { state: StudentsPageState }) {
  const {
    tab,
    setTab,
    t,
    counts,
    search,
    setSearch,
    sortField,
    sortOrder,
    setSortField,
    setSortOrder,
  } = state;

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {/* Start Group: Search + Status Filter Pill Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center min-w-0">
        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={t("search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full bg-white border-slate-200 shadow-control ps-9"
            data-testid="student-search"
          />
        </div>

        {/* Status Filter Pill Tabs */}
        <Tabs
          value={tab}
          onValueChange={setTab}
          className="max-w-full"
          data-testid="students-filter"
        >
          <TabsList variant="pill" className="max-w-full overflow-x-auto">
            <TabsTrigger value="all" data-testid="tab-all">
              <span>{t("all")}</span>
              <span className="rounded-full bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700">
                {counts.all}
              </span>
            </TabsTrigger>
            <TabsTrigger value="active" data-testid="tab-active">
              <span>{t("active_students")}</span>
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-emerald-700">
                {counts.active}
              </span>
            </TabsTrigger>
            <TabsTrigger value="on_leave" data-testid="tab-on-leave">
              <span>{t("on_leave_students")}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  counts.on_leave
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-200/70 text-slate-700"
                }`}
              >
                {counts.on_leave}
              </span>
            </TabsTrigger>
            <TabsTrigger value="expiring_soon" data-testid="tab-expiring-soon">
              <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <span>{t("expiring_soon")}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  counts.expiring_soon
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-200/70 text-slate-700"
                }`}
              >
                {counts.expiring_soon}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* End Group: Sort Pill Select */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2 shrink-0">
        <span className="text-xs text-slate-500 whitespace-nowrap">{t("sort_by")}:</span>
        <Select
          value={`${sortField}-${sortOrder}`}
          onValueChange={(val) => {
            const [f, o] = val.split("-") as [SortField, SortOrder];
            setSortField(f);
            setSortOrder(o);
          }}
        >
          <SelectTrigger
            className="w-full sm:w-[180px] rounded-full bg-white border-slate-200 shadow-control text-xs"
            data-testid="sort-select"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="name-asc">{t("sort_name_asc")}</SelectItem>
            <SelectItem value="name-desc">{t("sort_name_desc")}</SelectItem>
            <SelectItem value="universityId-asc">{t("sort_id_asc")}</SelectItem>
            <SelectItem value="nationality-asc">{t("nationality")}</SelectItem>
            <SelectItem value="academicStatus-asc">{t("sort_status")}</SelectItem>
            <SelectItem value="residenceStatus-asc">{t("sort_residence")}</SelectItem>
            <SelectItem value="program-asc">{t("program_study")}</SelectItem>
            <SelectItem value="residency_expiry-asc">{t("students_sort_identity_asc")}</SelectItem>
            <SelectItem value="residency_expiry-desc">{t("students_sort_identity_desc")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
