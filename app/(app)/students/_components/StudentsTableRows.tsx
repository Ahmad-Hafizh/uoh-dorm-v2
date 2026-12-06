"use client";

import { KeyRound, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TableCell, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getCountryLabel } from "@/constants/countries";
import {
  getExpiryInfo,
  getExpiryTooltipText,
  getStudentDisplayName,
  resolveStudentResidencyType,
} from "../_lib/expiry";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentStatusCell } from "./StudentStatusCell";
import { StudentWhatsAppMenu } from "./StudentWhatsAppMenu";

export function StudentsTableRows({ state }: { state: StudentsPageState }) {
  const {
    sorted,
    lang,
    openResidenceModal,
    t,
    getProgramDisplay,
    openEdit,
    openResetPassword,
    isAdmin,
    canDelete,
    del,
    isAdminOrStaff,
    selectedIds,
    toggleSelectRow,
    setQuickViewStudentId,
    handleCopySinglePhone,
  } = state;

  return (
    <>
      {sorted.map((r) => {
        const arabicName = r.arabicName || r.full_name || "—";
        const englishName = r.englishName || "";
        const displayName = getStudentDisplayName(r, lang);
        const isInside = (r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
        const isOnLeave = r.academicStatus === "ON_LEAVE";
        const isSelected = selectedIds.has(r.id);
        const programText = getProgramDisplay(r.programStudy || r.program);
        const residenceTooltip = isInside
          ? r.room_number
            ? `${t("room")} ${r.room_number}`
            : t("change_residence_status")
          : r.address || t("change_residence_status");

        const residencyType = resolveStudentResidencyType(r);
        const residencyExpiryInfo = getExpiryInfo(r.residency_expiry || r.iqomah_expiry);
        const residencyExpiryTooltip = getExpiryTooltipText(residencyExpiryInfo, t);
        const hasExpiryAlert =
          residencyExpiryInfo.level === "expired" ||
          residencyExpiryInfo.level === "critical" ||
          residencyExpiryInfo.level === "warning";
        const expiryTone =
          residencyExpiryInfo.level === "expired" || residencyExpiryInfo.level === "critical"
            ? "destructive"
            : residencyExpiryInfo.level === "warning"
              ? "warning"
              : "neutral";

        return (
          <TableRow
            key={r.id}
            data-state={isSelected ? "selected" : undefined}
            className={isSelected ? "bg-primary/[0.04]" : undefined}
            data-testid={`student-row-${r.id}`}
          >
            {isAdminOrStaff && (
              <TableCell className="w-10 px-3 text-center">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => toggleSelectRow(r.id)}
                  aria-label={displayName}
                  data-testid={`select-student-${r.id}`}
                />
              </TableCell>
            )}

            {/* 1. Student ID */}
            <TableCell className="whitespace-nowrap font-medium text-slate-800 text-[13px]">
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {r.universityId || "—"}
              </span>
            </TableCell>

            {/* 2. Student (clickable -> Quick-View Drawer) */}
            <TableCell>
              <div className="leading-snug">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setQuickViewStudentId(r.id)}
                  className="min-h-0 h-auto p-0 font-semibold text-slate-900 hover:text-primary text-start text-[13px] whitespace-normal"
                  title={t("view_quick_details")}
                  data-testid={`quick-view-trigger-${r.id}`}
                >
                  {arabicName}
                </Button>
                {englishName && englishName !== arabicName && (
                  <div className="text-xs text-slate-500 mt-0.5">{englishName}</div>
                )}
              </div>
            </TableCell>

            {/* 3. Identity No. + Color-Coded Expiry Pill */}
            <TableCell className="whitespace-nowrap text-[13px] text-slate-700">
              <div className="text-xs leading-tight space-y-1">
                <div className="flex items-center gap-1.5">
                  <span dir="ltr" className="inline-block font-mono tabular-nums text-slate-800">
                    {r.residency_number || "—"}
                  </span>
                  <StatusBadge
                    tone={residencyType === "STUDENT_VISA" ? "success" : "info"}
                    label={
                      residencyType === "STUDENT_VISA"
                        ? t("residency_student_visa")
                        : t("residency_iqomah")
                    }
                    className="text-[10px] px-2 py-0"
                  />
                </div>
                {residencyExpiryInfo.dateStr && (
                  <div className="flex items-center gap-1.5">
                    <span
                      dir="ltr"
                      title={residencyExpiryTooltip ?? undefined}
                      data-testid={`residency-expiry-badge-${r.id}`}
                      className="inline-flex"
                    >
                      <StatusBadge
                        tone={expiryTone}
                        label={residencyExpiryInfo.dateStr}
                        className="font-mono tabular-nums text-[10px] px-2 py-0"
                      />
                    </span>
                    {hasExpiryAlert && residencyExpiryTooltip && (
                      <span
                        className={`text-[10px] font-medium tabular-nums ${
                          residencyExpiryInfo.level === "warning"
                            ? "text-amber-700"
                            : "text-rose-600"
                        }`}
                      >
                        {residencyExpiryTooltip}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </TableCell>

            {/* 4. Nationality */}
            <TableCell className="whitespace-nowrap text-[13px] text-slate-700">
              {getCountryLabel(r.nationality, lang) || "—"}
            </TableCell>

            {/* 5. Academic Status */}
            <StudentStatusCell state={state} isOnLeave={isOnLeave} r={r} />

            {/* 6. Residence Status */}
            <TableCell className="whitespace-nowrap">
              <Button
                type="button"
                variant="ghost"
                onClick={() => openResidenceModal(r)}
                title={residenceTooltip}
                aria-label={residenceTooltip}
                className="min-h-0 h-auto p-0 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <StatusBadge
                  status={isInside ? "inside_sakan" : "outside_sakan"}
                  tone={isInside ? "info" : "neutral"}
                  dot
                  className="cursor-pointer transition-opacity hover:opacity-85"
                />
              </Button>
            </TableCell>

            {/* 7. Program */}
            <TableCell className="text-[13px] text-slate-700">
              <div className="truncate max-w-[160px]" title={programText}>
                {programText}
              </div>
            </TableCell>

            {/* 8. Actions: Contact Menu + Edit + Reset Password + Delete */}
            <TableCell className="whitespace-nowrap">
              <div className="flex items-center justify-end gap-1">
                <StudentWhatsAppMenu
                  student={r}
                  mode="row"
                  onCopyPhone={handleCopySinglePhone}
                />

                <Button
                  size="icon"
                  variant="ghost"
                  className="text-slate-600 hover:text-slate-900"
                  onClick={() => openEdit(r)}
                  data-testid={`edit-${r.id}`}
                  title={t("edit")}
                  aria-label={t("edit")}
                >
                  <Pencil className="h-4 w-4" />
                </Button>

                {isAdmin && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                    onClick={() => openResetPassword(r)}
                    data-testid={`reset-password-${r.id}`}
                    title={t("reset_password")}
                    aria-label={t("reset_password")}
                  >
                    <KeyRound className="h-4 w-4" />
                  </Button>
                )}

                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                    onClick={() => del(r.id)}
                    data-testid={`del-${r.id}`}
                    title={t("delete")}
                    aria-label={t("delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}
