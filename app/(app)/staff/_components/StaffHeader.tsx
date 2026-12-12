"use client";

import { Plus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StaffPageState } from "../_lib/useStaffPage";
import { AssignStudentAssistantDialog } from "./AssignStudentAssistantDialog";
import { StaffFormDialog } from "./StaffFormDialog";

export function StaffHeader({ state }: { state: StaffPageState }) {
  const {
    t,
    activeTab,
    openNew,
    openAssignStudent,
    assignDialogOpen,
    setAssignDialogOpen,
    editingDelegation,
    load,
  } = state;

  return (
    <>
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
        data-testid="staff-header"
      >
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("staff_page_title")}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={activeTab === "assistants" ? "pillPrimary" : "pillSecondary"}
            onClick={openAssignStudent}
            className="gap-1.5"
            data-testid="assign-assistant-btn"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span className="sm:hidden">{t("staff_assign_assistant_short")}</span>
            <span className="hidden sm:inline">{t("staff_assign_assistant_btn")}</span>
          </Button>

          <Button
            type="button"
            variant={activeTab === "staff" ? "pillPrimary" : "pillSecondary"}
            onClick={openNew}
            className="gap-1.5"
            data-testid="add-staff-btn"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="sm:hidden">{t("add")}</span>
            <span className="hidden sm:inline">{t("add_staff")}</span>
          </Button>
        </div>
      </div>

      <StaffFormDialog state={state} />
      <AssignStudentAssistantDialog
        open={assignDialogOpen}
        onOpenChange={setAssignDialogOpen}
        editing={editingDelegation}
        onSaved={() => void load(false)}
      />
    </>
  );
}
