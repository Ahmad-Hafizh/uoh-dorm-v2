"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getCountryLabel } from "@/constants/countries";
import { Trash2, Pencil } from "lucide-react";
import { FileThumb } from "@/components/shared/FilePreview";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentStatusCell } from "./StudentStatusCell";

export function StudentsTableRows({ state }: { state: StudentsPageState }) {
  const { sorted, lang, openResidenceModal, t, getProgramDisplay, openEdit, canDelete, del } =
    state;
  return (
    <>
      {sorted.map((r) => {
        const displayName = r.arabicName || r.full_name || "—";
        const englishName = r.englishName || "";
        const isInside = (r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
        const isOnLeave = r.academicStatus === "ON_LEAVE";

        return (
          <tr
            key={r.id}
            className="border-t border-slate-100 hover:bg-slate-50/60"
            data-testid={`student-row-${r.id}`}
          >
            {/* Student Info: Arabic Name, English Name, University ID */}
            <td className="px-4 py-3">
              <div className="leading-tight">
                <div className="font-semibold text-slate-900">{displayName}</div>
                {englishName && englishName !== displayName && (
                  <div className="text-xs text-muted-foreground mt-0.5">{englishName}</div>
                )}
                {r.universityId && (
                  <div className="text-[11px] text-primary font-mono mt-0.5">
                    {lang === "ar" ? "الرقم الجامعي: " : "ID: "}
                    {r.universityId}
                  </div>
                )}
              </div>
            </td>

            {/* Nationality */}
            <td className="px-4 py-3">{getCountryLabel(r.nationality, lang)}</td>

            {/* Academic Status with Quick Change Dropdown */}
            <StudentStatusCell state={state} isOnLeave={isOnLeave} r={r} />

            {/* Residence Status with Quick Change Modal Trigger */}
            <td className="px-4 py-3">
              <div className="flex flex-col gap-0.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openResidenceModal(r)}
                  className="h-auto p-1 hover:bg-slate-100 flex items-center gap-1.5 w-fit"
                  title={lang === "ar" ? "تعديل حالة وعنوان السكن" : t("change_residence_status")}
                >
                  {isInside ? (
                    <Badge
                      variant="outline"
                      className="border-primary/30 text-primary bg-primary/5 text-[11px]"
                    >
                      {lang === "ar" ? "داخل السكن" : t("inside_sakan")}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-sky-300 text-sky-800 bg-sky-50 text-[11px]"
                    >
                      {lang === "ar" ? "خارج السكن" : t("outside_sakan")}
                    </Badge>
                  )}
                  <Pencil className="h-2.5 w-2.5 text-muted-foreground opacity-60" />
                </Button>
                <div className="text-xs text-slate-700 ps-1 font-medium truncate max-w-[160px]">
                  {isInside
                    ? r.room_number
                      ? `${lang === "ar" ? "غرفة" : "Room"} ${r.room_number}`
                      : "—"
                    : r.address || "—"}
                </div>
              </div>
            </td>

            {/* Academic Program & Year */}
            <td className="px-4 py-3">
              <div className="text-xs leading-tight">
                <div className="font-medium text-slate-800">
                  {getProgramDisplay(r.programStudy || r.program)}
                </div>
                <div className="text-muted-foreground mt-0.5">
                  {r.academicYear || r.academic_year || "—"}
                </div>
              </div>
            </td>

            {/* Identity / Residency */}
            <td className="px-4 py-3 tabular-nums">
              <div className="text-xs">
                <div>{r.residency_number}</div>
                <Badge
                  variant="secondary"
                  className="bg-slate-100 text-slate-700 hover:bg-slate-100 text-[10px] mt-0.5"
                >
                  {r.residency_expiry}
                </Badge>
                {r.residency_type && r.residency_type === "STUDENT_VISA" ? (
                  <span className="block text-[10px] text-emerald-600 font-medium mt-0.5">
                    فيزا تعليمية
                  </span>
                ) : (
                  <span className="block text-[10px] text-blue-600 font-medium mt-0.5">إقامة</span>
                )}
              </div>
            </td>

            {/* Attachments */}
            <td className="px-4 py-3">
              <div className="flex gap-1.5">
                {r.passport_file_id && (
                  <FileThumb
                    fileId={r.passport_file_id}
                    label={t("passport")}
                    testid={`passport-${r.id}`}
                  />
                )}
                {r.residency_file_id && (
                  <FileThumb
                    fileId={r.residency_file_id}
                    label={lang === "ar" ? "الهوية" : "Identity"}
                    testid={`residency-${r.id}`}
                  />
                )}
                {!r.passport_file_id && !r.residency_file_id && (
                  <span className="text-[10px] text-muted-foreground">—</span>
                )}
              </div>
            </td>

            {/* Actions */}
            <td className="px-4 py-3">
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openEdit(r)}
                  data-testid={`edit-${r.id}`}
                  title={t("edit")}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {canDelete && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => del(r.id)}
                    data-testid={`delete-${r.id}`}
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
