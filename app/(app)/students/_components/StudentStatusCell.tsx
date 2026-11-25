"use client";

import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { CheckCircle2, AlertCircle } from "lucide-react";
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
    <td className="px-4 py-3 whitespace-nowrap">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            title={lang === "ar" ? "تغيير الحالة الأكاديمية" : t("change_academic_status")}
          >
            {isOnLeave ? (
              <Badge
                variant="destructive"
                className="bg-amber-500 hover:bg-amber-600 text-white rounded-md px-2.5 py-1 gap-1.5 text-xs font-medium cursor-pointer border-0 shadow-none"
              >
                <AlertCircle className="h-3.5 w-3.5" />
                {lang === "ar" ? "مؤجل" : t("status_on_leave")}
              </Badge>
            ) : (
              <Badge
                variant="default"
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-md px-2.5 py-1 gap-1.5 text-xs font-medium cursor-pointer border-0 shadow-none"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {lang === "ar" ? "منتظم" : t("status_active")}
              </Badge>
            )}
          </button>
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
