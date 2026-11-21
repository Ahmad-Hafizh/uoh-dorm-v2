"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search } from "lucide-react";
import { SortField, SortOrder } from "../_lib/types";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentsFilterTabs({ state }: { state: StudentsPageState }) {
  const {
    tab,
    setTab,
    t,
    counts,
    lang,
    search,
    setSearch,
    sortField,
    sortOrder,
    setSortField,
    setSortOrder,
  } = state;
  return (
    <div className="flex flex-col gap-3">
      <Tabs value={tab} onValueChange={setTab} data-testid="students-filter">
        <TabsList className="bg-slate-100 h-auto p-1 gap-1 flex-wrap">
          <TabsTrigger value="all" className="gap-1.5" data-testid="tab-all">
            {t("all")}
            <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
              {counts.all}
            </span>
          </TabsTrigger>
          <TabsTrigger value="active" className="gap-1.5" data-testid="tab-active">
            {lang === "ar" ? "منتظمون" : t("active_students")}
            <span className="text-[10px] rounded-full bg-emerald-100 text-emerald-800 px-1.5 py-0.5 tabular-nums font-semibold">
              {counts.active}
            </span>
          </TabsTrigger>
          <TabsTrigger value="on_leave" className="gap-1.5" data-testid="tab-on-leave">
            {lang === "ar" ? "مجازون / مؤجلون" : t("on_leave_students")}
            <span
              className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${counts.on_leave ? "bg-amber-100 text-amber-800" : "bg-white text-slate-600"}`}
            >
              {counts.on_leave}
            </span>
          </TabsTrigger>
          <TabsTrigger value="inside_sakan" className="gap-1.5" data-testid="tab-inside-sakan">
            {lang === "ar" ? "داخل السكن" : t("inside_sakan")}
            <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
              {counts.inside_sakan}
            </span>
          </TabsTrigger>
          <TabsTrigger value="outside_sakan" className="gap-1.5" data-testid="tab-outside-sakan">
            {lang === "ar" ? "خارج السكن" : t("outside_sakan")}
            <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
              {counts.outside_sakan}
            </span>
          </TabsTrigger>
          <TabsTrigger value="missing_any" className="gap-1.5" data-testid="tab-missing-any">
            {t("missing_docs")}
            <span
              className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${counts.missing_any ? "bg-red-100 text-red-800" : "bg-white text-slate-600"}`}
            >
              {counts.missing_any}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9"
            data-testid="student-search"
          />
        </div>

        <div className="flex items-center gap-2 ms-auto">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {lang === "ar" ? "ترتيب حسب:" : t("sort_by") + ":"}
          </span>
          <Select
            value={`${sortField}-${sortOrder}`}
            onValueChange={(val) => {
              const [f, o] = val.split("-") as [SortField, SortOrder];
              setSortField(f);
              setSortOrder(o);
            }}
          >
            <SelectTrigger className="w-[200px] h-9 text-xs" data-testid="sort-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="name-asc">
                {lang === "ar" ? "الاسم (أ – ي)" : t("sort_name_asc")}
              </SelectItem>
              <SelectItem value="name-desc">
                {lang === "ar" ? "الاسم (ي – أ)" : t("sort_name_desc")}
              </SelectItem>
              <SelectItem value="universityId-asc">
                {lang === "ar" ? "الرقم الجامعي" : t("sort_id_asc")}
              </SelectItem>
              <SelectItem value="nationality-asc">
                {lang === "ar" ? "الجنسية" : t("nationality")}
              </SelectItem>
              <SelectItem value="academicStatus-asc">
                {lang === "ar" ? "الحالة الأكاديمية" : t("sort_status")}
              </SelectItem>
              <SelectItem value="residenceStatus-asc">
                {lang === "ar" ? "حالة السكن" : t("sort_residence")}
              </SelectItem>
              <SelectItem value="program-asc">
                {lang === "ar" ? "البرنامج الأكاديمي" : t("program")}
              </SelectItem>
              <SelectItem value="residency_expiry-asc">
                {lang === "ar" ? "انتهاء الهوية (الأقرب)" : t("sort_iqomah_asc")}
              </SelectItem>
              <SelectItem value="residency_expiry-desc">
                {lang === "ar" ? "انتهاء الهوية (الأبعد)" : t("sort_iqomah_desc")}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
