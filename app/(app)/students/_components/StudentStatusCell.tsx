"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Student } from "../_lib/types";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentStatusCell({
  state,
  isOnLeave,
  r,
}: {
  state: StudentsPageState;
  isOnLeave: boolean;
  r: Student;
}) {
  const { t, updateAcademicStatus } = state;

  return (
    <TableCell className="whitespace-nowrap">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="min-h-0 h-auto p-0 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-ring"
            title={t("change_academic_status")}
            aria-label={t("change_academic_status")}
          >
            <StatusBadge
              status={isOnLeave ? "on_leave" : "active"}
              label={isOnLeave ? t("status_on_leave") : t("status_active")}
              dot
              className="cursor-pointer transition-opacity hover:opacity-85"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel className="text-xs text-slate-500">
            {t("change_academic_status")}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => updateAcademicStatus(r, "ACTIVE")}
            className="gap-2 cursor-pointer text-xs"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
            <span>{t("status_active")}</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => updateAcademicStatus(r, "ON_LEAVE")}
            className="gap-2 cursor-pointer text-xs text-amber-700 focus:text-amber-700"
          >
            <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
            <span>{t("status_on_leave")}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </TableCell>
  );
}
