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
import { Search, X } from "lucide-react";
import { CategoryType } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementsFilters({ state }: { state: AnnouncementsPageState }) {
  const { t, search, setSearch, selectedCategory, setSelectedCategory, tabFilter, setTabFilter } =
    state;
  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("search_announcements")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9 pe-8 h-9 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Full Category Dropdown Filter */}
        <Select
          value={selectedCategory}
          onValueChange={(val) => setSelectedCategory(val as CategoryType | "ALL")}
        >
          <SelectTrigger className="w-full sm:w-[210px] h-9 text-xs">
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
        className="w-auto shrink-0"
      >
        <TabsList className="grid grid-cols-4 h-9">
          <TabsTrigger value="all" className="text-xs px-2.5">
            {t("filter_all")}
          </TabsTrigger>
          <TabsTrigger value="pinned" className="text-xs px-2.5">
            {t("pinned")}
          </TabsTrigger>
          <TabsTrigger value="forms" className="text-xs px-2.5">
            {t("filter_forms")}
          </TabsTrigger>
          <TabsTrigger value="urgent" className="text-xs px-2.5">
            {t("cat_urgent")}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
