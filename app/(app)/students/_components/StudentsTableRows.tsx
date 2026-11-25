"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getCountryLabel } from "@/constants/countries";
import { Trash2, Pencil } from "lucide-react";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentStatusCell } from "./StudentStatusCell";

export function StudentsTableRows({ state }: { state: StudentsPageState }) {
  const { sorted, lang, openResidenceModal, t, getProgramDisplay, openEdit, canDelete, del } =
    state;
  return (
    <>
      {sorted.map((r) => {
        const arabicName = r.arabicName || r.full_name || "—";
        const englishName = r.englishName || "";
        const isInside = (r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
        const isOnLeave = r.academicStatus === "ON_LEAVE";
        const programText = getProgramDisplay(r.programStudy || r.program);
        const residenceTooltip = isInside
          ? r.room_number
            ? `${lang === "ar" ? "غرفة" : "Room"} ${r.room_number}`
            : lang === "ar"
              ? "تعديل حالة السكن"
              : t("change_residence_status")
          : r.address || (lang === "ar" ? "تعديل عنوان السكن" : t("change_residence_status"));

        return (
          <tr
            key={r.id}
            className="border-t border-slate-100 hover:bg-slate-50/60 transition-colors"
            data-testid={`student-row-${r.id}`}
          >
            {/* 1. Student Id */}
            <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-800 tabular-nums text-[13px]">
              {r.universityId || "—"}
            </td>

            {/* 2. Student (Arabic + English stacked) */}
            <td className="px-4 py-3.5">
              <div className="leading-snug">
                <div className="font-medium text-slate-900 text-[13px]">{arabicName}</div>
                {englishName && englishName !== arabicName && (
                  <div className="text-xs text-slate-500 mt-0.5">{englishName}</div>
                )}
              </div>
            </td>

            {/* 3. Identity No. */}
            <td className="px-4 py-3.5 whitespace-nowrap text-[13px] text-slate-700 tabular-nums">
              {r.residency_number || "—"}
            </td>

            {/* 4. Nationality */}
            <td className="px-4 py-3.5 whitespace-nowrap text-[13px] text-slate-700">
              {getCountryLabel(r.nationality, lang) || "—"}
            </td>

            {/* 5. Academic Status */}
            <StudentStatusCell state={state} isOnLeave={isOnLeave} r={r} />

            {/* 6. Residence Status */}
            <td className="px-4 py-3.5 whitespace-nowrap">
              <button
                type="button"
                onClick={() => openResidenceModal(r)}
                title={residenceTooltip}
                className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                {isInside ? (
                  <Badge
                    variant="outline"
                    className="border-blue-200 bg-blue-50/80 text-blue-600 hover:bg-blue-100/70 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
                  >
                    {lang === "ar" ? "داخل السكن" : "Inside dormitory"}
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
                  >
                    {lang === "ar" ? "خارج السكن" : "Outside dormitory"}
                  </Badge>
                )}
              </button>
            </td>

            {/* 7. Program */}
            <td className="px-4 py-3.5 text-[13px] text-slate-700">
              <div className="truncate max-w-[160px]" title={programText}>
                {programText}
              </div>
            </td>

            {/* 8. Actions */}
            <td className="px-4 py-3.5 whitespace-nowrap">
              <div className="flex items-center justify-end gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-slate-600 hover:text-slate-900"
                  onClick={() => openEdit(r)}
                  data-testid={`edit-${r.id}`}
                  title={t("edit")}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                    onClick={() => del(r.id)}
                    data-testid={`del-${r.id}`}
                    title={t("delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </td>
          </tr>
        );
      })}
    </>
  );
}
