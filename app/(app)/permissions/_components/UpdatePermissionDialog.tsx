"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { FileText, Loader2, MapPin } from "lucide-react";
import { DEFAULT_NOTES, PERMISSION_STATUSES } from "../_lib/constants";
import { isDefaultOrLegacyNote } from "../_lib/utils";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

const BILINGUAL_APPROVAL_TEMPLATE = `${DEFAULT_NOTES.ar}\n${DEFAULT_NOTES.en}`;

export function UpdatePermissionDialog({ state }: { state: PermissionsPageState }) {
  const {
    edit,
    setEdit,
    t,
    lang,
    submitEdit,
    saving,
    permissionSettings,
    geofenceSettings,
    isAdmin,
    user,
  } = state;
  const isSelfRow = Boolean(edit && !isAdmin && user && edit.user_id === user.id);

  const handleFillTemplate = () => {
    if (!edit) return;
    const saved = permissionSettings.default_approval_note?.trim();
    const templateText =
      saved && !isDefaultOrLegacyNote(saved) ? saved : BILINGUAL_APPROVAL_TEMPLATE;
    setEdit({ ...edit, admin_note: templateText });
  };

  return (
    <Dialog open={!!edit} onOpenChange={(o) => !o && !saving && setEdit(null)}>
      <DialogContent className="max-w-md focus:outline-none">
        <DialogHeader>
          <DialogTitle>{t("update")}</DialogTitle>
          <DialogDescription>{t("perm_update_dialog_desc")}</DialogDescription>
        </DialogHeader>
        {edit && (
          <form onSubmit={submitEdit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>{t("status")}</Label>
              <Select
                value={(edit.status || "").toUpperCase()}
                onValueChange={(v) => edit && setEdit({ ...edit, status: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERMISSION_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>{t("admin_note")}</Label>
                <button
                  type="button"
                  onClick={handleFillTemplate}
                  data-testid="perm-fill-template-btn"
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <FileText className="h-3.5 w-3.5 text-slate-500" />
                  <span>{lang === "ar" ? "تعبئة بالقالب" : "Fill with template"}</span>
                </button>
              </div>
              <Textarea
                rows={4}
                value={edit.admin_note || ""}
                onChange={(e) => edit && setEdit({ ...edit, admin_note: e.target.value })}
              />
            </div>

            {/* Per-Permission GPS Geofencing Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] px-3.5 py-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800">
                    {lang === "ar"
                      ? "تفعيل التحقق الجغرافي (GPS) عند العودة"
                      : "Require GPS Geofence on Return"}
                  </div>
                  <p className="mt-0.5 text-[0.6875rem] text-slate-500 leading-snug">
                    {geofenceSettings.enabled
                      ? lang === "ar"
                        ? "يتطلب وجود الطالب داخل نطاق السكن عند تسجيل العودة."
                        : "Requires student to be inside the dorm radius to mark returned."
                      : lang === "ar"
                        ? "التحقق الجغرافي العام معطّل حالياً في إعدادات التصاريح."
                        : "Global geofencing is currently off in Permission Settings."}
                  </p>
                </div>
              </div>
              <Switch
                checked={Boolean(edit.require_geofence)}
                onCheckedChange={(checked) =>
                  edit && setEdit({ ...edit, require_geofence: checked })
                }
                aria-label={
                  lang === "ar"
                    ? "تفعيل التحقق الجغرافي عند العودة"
                    : "Require GPS Geofence on Return"
                }
                data-testid="perm-update-geofence-switch"
              />
            </div>

            <DialogFooter>
              {isSelfRow && (
                <p className="w-full text-xs font-medium text-amber-700 sm:me-auto sm:w-auto">
                  {t("self_action_forbidden")}
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setEdit(null)}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={saving || isSelfRow}
                className="w-full sm:w-auto"
                data-testid="perm-update-submit"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{t("bulk_updating")}</span>
                  </>
                ) : (
                  t("update")
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
