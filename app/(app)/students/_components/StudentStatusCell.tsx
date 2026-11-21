"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { CheckCircle2, AlertCircle, ChevronDown } from "lucide-react";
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
  const { lang, t, updateAcademicStatus } = state;
  return (
    <td className="px-4 py-3">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-auto p-1.5 hover:bg-slate-100 flex items-center gap-1 text-xs"
            title={lang === "ar" ? "تغيير الحالة الأكاديمية" : t("change_academic_status")}
          >
            {isOnLeave ? (
              <Badge
                variant="destructive"
                className="bg-amber-600 hover:bg-amber-700 text-white gap-1 text-[11px] cursor-pointer"
              >
                <AlertCircle className="h-3 w-3" />
                {lang === "ar" ? "مجاز / مؤجل" : t("status_on_leave")}
              </Badge>
            ) : (
              <Badge
                variant="default"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 text-[11px] cursor-pointer"
              >
                <CheckCircle2 className="h-3 w-3" />
                {lang === "ar" ? "منتظم" : t("status_active")}
              </Badge>
            )}
            <ChevronDown className="h-3 w-3 text-muted-foreground opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel className="text-xs">
            {lang === "ar" ? "تغيير الحالة الأكاديمية" : t("change_academic_status")}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => updateAcademicStatus(r, "ACTIVE")}
            className="gap-2 cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {lang === "ar" ? "منتظم (Active)" : t("status_active")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => updateAcademicStatus(r, "ON_LEAVE")}
            className="gap-2 cursor-pointer text-amber-700 focus:text-amber-700"
          >
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            {lang === "ar" ? "مجاز / مؤجل (On Leave)" : t("status_on_leave")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </td>
  );
}
