"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
import { Loader2 } from "lucide-react";
import { PERMISSION_STATUSES } from "../_lib/constants";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function UpdatePermissionDialog({ state }: { state: PermissionsPageState }) {
  const { edit, setEdit, t, submitEdit, saving } = state;
  return (
    <Dialog open={!!edit} onOpenChange={(o) => !o && !saving && setEdit(null)}>
      <DialogContent className="max-w-md">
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
              <Label>{t("admin_note")}</Label>
              <Textarea
                rows={3}
                value={edit.admin_note || ""}
                onChange={(e) => edit && setEdit({ ...edit, admin_note: e.target.value })}
              />
            </div>
            <DialogFooter>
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
                disabled={saving}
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
