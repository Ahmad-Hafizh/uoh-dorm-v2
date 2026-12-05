"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, X } from "lucide-react";
import { CategoryType } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementsFilters({ state }: { state: AnnouncementsPageState }) {
  const { t, search, setSearch, selectedCategory, setSelectedCategory, tabFilter, setTabFilter } =
    state;
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:flex-1">
        {/* Search Bar */}
        <div className="relative w-full sm:flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("search_announcements")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-full bg-white border-slate-200 shadow-control ps-9 pe-10"
          />
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSearch("")}
              aria-label={t("ann_clear_search")}
              className="absolute end-1 top-1/2 -translate-y-1/2 h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {/* Full Category Dropdown Filter */}
        <Select
          value={selectedCategory}
          onValueChange={(val) => setSelectedCategory(val as CategoryType | "ALL")}
        >
          <SelectTrigger className="w-full sm:w-[200px] rounded-full bg-white border-slate-200 shadow-control">
            <SelectValue placeholder={t("all_categories")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("all_categories")}</SelectItem>
            <SelectItem value="GENERAL">{t("cat_general")}</SelectItem>
            <SelectItem value="URGENT">{t("cat_urgent")}</SelectItem>
            <SelectItem value="TRANSPORT">{t("cat_transport")}</SelectItem>
            <SelectItem value="IMMIGRATION">{t("cat_immigration")}</SelectItem>
            <SelectItem value="EVENT">{t("cat_event")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Filter Tabs */}
      <Tabs
        value={tabFilter}
        onValueChange={(v) => setTabFilter(v as "all" | "pinned" | "forms" | "urgent")}
        className="w-full max-w-full lg:w-auto shrink-0"
      >
        <TabsList variant="pill">
          <TabsTrigger value="all">{t("filter_all")}</TabsTrigger>
          <TabsTrigger value="pinned">{t("pinned")}</TabsTrigger>
          <TabsTrigger value="forms">{t("filter_forms")}</TabsTrigger>
          <TabsTrigger value="urgent">{t("cat_urgent")}</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
