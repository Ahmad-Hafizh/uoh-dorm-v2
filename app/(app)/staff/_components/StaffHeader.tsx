"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StaffPageState } from "../_lib/useStaffPage";
import { StaffFormDialog } from "./StaffFormDialog";

export function StaffHeader({ state }: { state: StaffPageState }) {
  const { t, openNew } = state;

  return (
    <>
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
        data-testid="staff-header"
      >
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("staff_page_title")}
        </h1>

        <Button
          type="button"
          variant="pillPrimary"
          onClick={openNew}
          className="gap-1.5"
          data-testid="add-staff-btn"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="sm:hidden">{t("add")}</span>
          <span className="hidden sm:inline">{t("add_staff")}</span>
        </Button>
      </div>

      <StaffFormDialog state={state} />
    </>
  );
}
