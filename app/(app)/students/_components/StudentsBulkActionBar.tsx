"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Building2,
  ChevronDown,
  ClipboardList,
  Loader2,
  MapPin,
  Phone,
  Printer,
  RefreshCw,
  X,
} from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentsBulkActionBar({ state }: { state: StudentsPageState }) {
  const { dir } = useI18n();
  const isRtl = dir === "rtl";
  const {
    t,
    isAdminOrStaff,
    selectedIds,
    bulkUpdating,
    handleCopyWAGroupList,
    handleCopySelectedPhones,
    handleBulkUpdateStatus,
    openPrintBuilder,
    clearSelection,
  } = state;

  if (!isAdminOrStaff || selectedIds.size === 0) return null;

  return (
    <div
      className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-white/95 backdrop-blur-sm shadow-md px-4 py-2.5 text-sm print:hidden"
      data-testid="students-selection-bar"
    >
      <div className="flex items-center gap-2 font-semibold text-primary">
        <Badge className="bg-primary text-primary-foreground px-2 py-0.5 tabular-nums text-xs">
          {selectedIds.size}
        </Badge>
        <span>
          {(selectedIds.size === 1 ? t("selected_count_singular") : t("selected_count")).replace(
            "{count}",
            String(selectedIds.size),
          )}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={handleCopyWAGroupList}
          className="gap-1.5 h-8 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
          data-testid="bulk-copy-wa-list-btn"
        >
          <ClipboardList className="h-3.5 w-3.5" />
          <span>{t("copy_wa_group_list")}</span>
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={handleCopySelectedPhones}
          className="gap-1.5 h-8 text-xs"
          data-testid="bulk-copy-phones-btn"
        >
          <Phone className="h-3.5 w-3.5" />
          <span>{t("copy_numbers")}</span>
        </Button>

        <DropdownMenu dir={isRtl ? "rtl" : "ltr"}>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              disabled={bulkUpdating}
              className="gap-1.5 h-8 text-xs"
              data-testid="bulk-update-status-btn"
            >
              {bulkUpdating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>{bulkUpdating ? t("bulk_updating") : t("bulk_update_status")}</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-56">
            <DropdownMenuLabel className="text-xs text-start text-muted-foreground">
              {t("residence_status")}
            </DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => void handleBulkUpdateStatus({ residenceStatus: "INSIDE_SAKAN" })}
              disabled={bulkUpdating}
              className="gap-2 cursor-pointer text-xs"
              data-testid="bulk-status-inside-sakan"
            >
              <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>{t("inside_sakan")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => void handleBulkUpdateStatus({ residenceStatus: "OUTSIDE_SAKAN" })}
              disabled={bulkUpdating}
              className="gap-2 cursor-pointer text-xs"
              data-testid="bulk-status-outside-sakan"
            >
              <MapPin className="h-3.5 w-3.5 text-sky-600 shrink-0" />
              <span>{t("outside_sakan")}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-start text-muted-foreground">
              {t("academic_status")}
            </DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => void handleBulkUpdateStatus({ academicStatus: "ACTIVE" })}
              disabled={bulkUpdating}
              className="gap-2 cursor-pointer text-xs"
              data-testid="bulk-status-active"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
              <span>{t("status_active")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => void handleBulkUpdateStatus({ academicStatus: "ON_LEAVE" })}
              disabled={bulkUpdating}
              className="gap-2 cursor-pointer text-xs text-amber-700 focus:text-amber-700"
              data-testid="bulk-status-on-leave"
            >
              <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
              <span>{t("status_on_leave")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          size="sm"
          onClick={() => openPrintBuilder("selected")}
          className="gap-1.5 h-8 text-xs"
          data-testid="print-selected-btn"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>{t("print_selected")}</span>
        </Button>

        <Button
          size="sm"
          variant="ghost"
          onClick={clearSelection}
          className="gap-1 h-8 text-xs text-slate-600 hover:text-slate-900"
          data-testid="clear-selection-btn"
        >
          <X className="h-3.5 w-3.5" />
          <span>{t("clear_selection")}</span>
        </Button>
      </div>
    </div>
  );
}
