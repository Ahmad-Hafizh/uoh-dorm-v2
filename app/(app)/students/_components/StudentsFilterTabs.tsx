"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Clock, GraduationCap, Plus, Printer, Search, Settings } from "lucide-react";
import { SortField, SortOrder } from "../_lib/types";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentForm } from "./StudentForm";
import { StudentsImportDialog } from "./StudentsImportDialog";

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
    isAdmin,
    isAdminOrStaff,
    selectedIds,
    openPrintBuilder,
    setPrintSettingsOpen,
    setProgramsModalOpen,
    open,
    setOpen,
    openNew,
    editing,
  } = state;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Search */}
      <div className="relative w-full sm:w-56 xl:w-60">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder={t("search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="ps-9 h-9 bg-white rounded-lg border-slate-200 text-xs"
          data-testid="student-search"
        />
      </div>

      {/* Status Filter Pills */}
      <Tabs value={tab} onValueChange={setTab} data-testid="students-filter">
        <TabsList className="bg-slate-100/90 h-9 p-1 gap-0.5 rounded-lg">
          <TabsTrigger
            value="all"
            className="gap-1.5 h-7 px-2.5 text-xs rounded-md"
            data-testid="tab-all"
          >
            {t("all")}
            <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
              {counts.all}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="active"
            className="gap-1.5 h-7 px-2.5 text-xs rounded-md"
            data-testid="tab-active"
          >
            {lang === "ar" ? "منتظمون" : "Active"}
            <span className="text-[10px] rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.5 tabular-nums font-semibold">
              {counts.active}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="on_leave"
            className="gap-1.5 h-7 px-2.5 text-xs rounded-md"
            data-testid="tab-on-leave"
          >
            {lang === "ar" ? "مؤجلون" : "On Leave"}
            <span
              className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${
                counts.on_leave
                  ? "bg-amber-100 text-amber-800"
                  : "bg-white text-slate-600"
              }`}
            >
              {counts.on_leave}
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="expiring_soon"
            className="gap-1.5 h-7 px-2.5 text-xs rounded-md"
            data-testid="tab-expiring-soon"
          >
            <Clock className="h-3.5 w-3.5 text-amber-600" />
            {t("expiring_soon")}
            <span
              className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${
                counts.expiring_soon
                  ? "bg-amber-100 text-amber-800"
                  : "bg-white text-slate-600"
              }`}
            >
              {counts.expiring_soon}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Sort Select */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {lang === "ar" ? "ترتيب حسب:" : `${t("sort_by")}:`}
        </span>
        <Select
          value={`${sortField}-${sortOrder}`}
          onValueChange={(val) => {
            const [f, o] = val.split("-") as [SortField, SortOrder];
            setSortField(f);
            setSortOrder(o);
          }}
        >
          <SelectTrigger
            className="w-[156px] h-9 bg-white rounded-lg border-slate-200 text-xs"
            data-testid="sort-select"
          >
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

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2 xl:ms-auto">
        {isAdminOrStaff && (
          <>
            <Button
              variant="outline"
              onClick={() => openPrintBuilder(selectedIds.size > 0 ? "selected" : "filtered")}
              className="h-9 rounded-lg bg-white border-primary/30 text-primary hover:bg-primary/5 hover:text-primary text-xs font-medium gap-1.5"
              data-testid="print-build-table-btn"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t("print_table_builder")}</span>
              {selectedIds.size > 0 && (
                <Badge
                  variant="secondary"
                  className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0 h-4 tabular-nums"
                >
                  {selectedIds.size}
                </Badge>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => setPrintSettingsOpen(true)}
              className="h-9 rounded-lg bg-white border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium gap-1.5"
              data-testid="students-print-settings-btn"
            >
              <Settings className="h-3.5 w-3.5 text-slate-500" />
              <span>{t("print_settings")}</span>
            </Button>
          </>
        )}

        {isAdmin && (
          <Button
            variant="outline"
            onClick={() => setProgramsModalOpen(true)}
            className="h-9 rounded-lg bg-white border-slate-200 text-xs font-medium gap-1.5"
            data-testid="manage-programs-btn"
          >
            <GraduationCap className="h-3.5 w-3.5 text-indigo-600" />
            {t("manage_programs")}
          </Button>
        )}

        <StudentsImportDialog state={state} />

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              onClick={openNew}
              className="h-9 rounded-lg text-xs font-medium gap-1.5"
              data-testid="add-student-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("add_student")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editing ? t("edit") : t("add_student")}</DialogTitle>
            </DialogHeader>
            <StudentForm state={state} />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
