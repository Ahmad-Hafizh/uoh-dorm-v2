"use client";

import {
  Bus,
  Calendar,
  Car,
  Home,
  Loader2,
  MapPin,
  Phone,
  Plane,
  TrainFront,
  User,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileThumb } from "@/components/shared/FilePreview";
import { Permission } from "../_lib/types";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

function TransportIcon({ mode }: { mode?: string | null }) {
  const m = (mode || "").toLowerCase();
  if (m === "flight") return <Plane className="h-4 w-4 text-slate-400 shrink-0" />;
  if (m === "train") return <TrainFront className="h-4 w-4 text-slate-400 shrink-0" />;
  if (m === "car") return <Car className="h-4 w-4 text-slate-400 shrink-0" />;
  return <Bus className="h-4 w-4 text-slate-400 shrink-0" />;
}

export function PermissionDetailDialog({
  permission,
  onClose,
  state,
}: {
  permission: Permission | null;
  onClose: () => void;
  state: PermissionsPageState;
}) {
  if (!permission) return null;

  const {
    t,
    lang,
    actionLoadingId,
    setEdit,
    setRejectTarget,
    setRejectNote,
    handleQuickStaffApprove,
    handleQuickMarkReturned,
    isPast24Hours,
    isPastEndDate,
  } = state;

  const normStatus = (permission.status || "").toUpperCase();
  const normType = (permission.permission_type || "").toUpperCase();
  const isAutoStarted = normStatus === "APPROVED" && isPast24Hours(permission.start_date);
  const effectiveStatus = isAutoStarted ? "ACTIVE" : normStatus;
  const isOverdue =
    (effectiveStatus === "ACTIVE" || effectiveStatus === "APPROVED") &&
    isPastEndDate(permission.end_date);
  const isBusy = actionLoadingId === permission.id;

  let statusLabel = t(effectiveStatus) || effectiveStatus;
  let statusClass = "bg-slate-100 text-slate-600";
  if (isOverdue) {
    statusLabel = t("overstay_badge");
    statusClass = "bg-rose-50 text-rose-600";
  } else if (effectiveStatus === "ACTIVE") {
    statusClass = "bg-emerald-50 text-emerald-700";
  } else if (effectiveStatus === "PENDING") {
    statusClass = "bg-blue-50 text-[#2563EB]";
  } else if (effectiveStatus === "APPROVED") {
    statusClass = "bg-sky-50 text-sky-700";
  } else if (effectiveStatus === "REJECTED" || effectiveStatus === "CANCELLED") {
    statusClass = "bg-rose-50 text-rose-600";
  }

  const typePillClass =
    normType === "VACATION"
      ? "bg-indigo-50 text-indigo-600"
      : normType === "OVERNIGHT"
        ? "bg-amber-50 text-amber-700"
        : "bg-blue-50 text-[#2563EB]";

  return (
    <Dialog open={!!permission} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-xl max-h-[90dvh] overflow-y-auto rounded-card focus:outline-none"
        data-testid="permission-detail-dialog"
      >
        <DialogHeader className="space-y-1.5 text-start">
          <DialogTitle className="pe-8 text-xl font-bold text-slate-900">
            {permission.user_name}
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            {permission.room_number && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Home className="h-3.5 w-3.5 text-slate-400" />
                {t("room")}: {permission.room_number}
              </span>
            )}
            {permission.phone && (
              <a
                href={`tel:${permission.phone}`}
                className="inline-flex items-center gap-1 text-[#2563EB] hover:underline tabular-nums"
              >
                <Phone className="h-3.5 w-3.5" />
                <span dir="ltr">{permission.phone}</span>
              </a>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Core Trip Metadata Box (Type & Status labels + Destination, Dates, Transport) */}
          <div className="space-y-3.5 rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex h-6 items-center rounded-md px-2.5 text-xs font-semibold ${typePillClass}`}
              >
                {t(normType) || normType}
              </span>
              <span
                className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${statusClass}`}
              >
                {isOverdue && <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />}
                {statusLabel}
              </span>
              {permission.require_geofence && (
                <span className="inline-flex h-6 items-center gap-1 rounded-md bg-slate-100 px-2.5 text-xs font-semibold text-slate-700">
                  <MapPin className="h-3 w-3 text-[#2563EB]" />
                  {lang === "ar" ? "تحقق GPS" : "GPS Required"}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-slate-200/70 pt-3 sm:grid-cols-2">
            <div className="space-y-1">
              <div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-400">
                {normType === "OVERNIGHT" ? t("overnight_address") : t("destination")}
              </div>
              <div className="flex items-start gap-1.5 text-sm font-semibold text-slate-900">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  {permission.destination || permission.overnight_address || "—"}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-400">
                {lang === "ar" ? "التواريخ" : "Dates"}
              </div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  {permission.start_date} → {permission.end_date}
                </span>
              </div>
            </div>

            {permission.transportation_mode && (
              <div className="space-y-1">
                <div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-400">
                  {t("transportation_mode")}
                </div>
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 capitalize">
                  <TransportIcon mode={permission.transportation_mode} />
                  <span>{t(permission.transportation_mode) || permission.transportation_mode}</span>
                </div>
              </div>
            )}

            {permission.emergency_contact && (
              <div className="space-y-1">
                <div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-400">
                  {t("emergency_contact")}
                </div>
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 tabular-nums">
                  <User className="h-4 w-4 shrink-0 text-slate-400" />
                  <span dir="ltr">{permission.emergency_contact}</span>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Reason */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500">{t("reason")}</div>
            <div className="rounded-2xl border border-[#EAEFF5] bg-white p-3.5 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
              {permission.reason || "—"}
            </div>
          </div>

          {/* Ticket Attachment */}
          {permission.ticket_attachment_id && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-500">{t("ticket_attachment")}</div>
              <FileThumb fileId={permission.ticket_attachment_id} label={t("ticket_attachment")} />
            </div>
          )}

          {/* Admin Note */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500">{t("admin_note")}</div>
            <div className="rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] p-3.5 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
              {permission.admin_note?.trim() ||
                (lang === "ar" ? "لا توجد ملاحظة إدارية." : "No admin note added yet.")}
            </div>
          </div>
        </div>

        <DialogFooter className="flex-wrap gap-2 pt-3">
          <button
            type="button"
            onClick={() => {
              const target = permission;
              onClose();
              setEdit(target);
            }}
            data-testid="detail-update-btn"
            className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            {t("update")}
          </button>

          {isOverdue && (
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                await handleQuickMarkReturned(permission.id);
                onClose();
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {lang === "ar" ? "تسجيل العودة" : "Log Return"}
            </button>
          )}

          {effectiveStatus === "PENDING" && !isOverdue && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  const target = permission;
                  onClose();
                  setRejectTarget(target);
                  setRejectNote("");
                }}
                className="inline-flex h-9 items-center justify-center rounded-full border border-rose-200 bg-rose-50 px-4 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-60"
              >
                {t("reject")}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  await handleQuickStaffApprove(permission.id);
                  onClose();
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {t("approve")}
              </button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
