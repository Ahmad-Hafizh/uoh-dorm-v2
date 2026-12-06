"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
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
import { PageHeader } from "@/components/shared/PageHeader";
import { Plus, Loader2 } from "lucide-react";
import { StaffPageState } from "../_lib/useStaffPage";

export function StaffHeader({ state }: { state: StaffPageState }) {
  const { t, rows, loadError, open, setOpen, openNew, editing, submit, form, setForm, saving } =
    state;

  return (
    <>
      <PageHeader
        title={t("staff_management")}
        subtitle={
          !loadError ? (
            <span className="tabular-nums">
              {t("staff_count_subtitle").replace("{count}", String(rows.length))}
            </span>
          ) : undefined
        }
        actions={
          <Button
            type="button"
            variant="pillPrimary"
            onClick={openNew}
            className="w-full sm:w-auto gap-1.5"
            data-testid="add-staff-btn"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t("add_staff")}</span>
          </Button>
        }
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? t("staff_edit_title") : t("add_staff")}</DialogTitle>
            <DialogDescription>
              {editing ? t("staff_edit_dialog_desc") : t("staff_add_dialog_desc")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4 pt-2" data-testid="staff-form">
            {!editing && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">{t("email")}</Label>
                <Input
                  type="email"
                  dir="ltr"
                  className="text-start tabular-nums"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">{t("name")}</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">{t("role")}</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="staff">{t("staff")}</SelectItem>
                  <SelectItem value="admin">{t("admin")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                {editing ? t("change_password") : t("password")}
              </Label>
              <PasswordInput
                dir="ltr"
                className="text-start"
                required={!editing}
                placeholder={editing ? t("leave_blank_keep") : ""}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <DialogFooter className="border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                variant="pillPrimary"
                disabled={saving}
                className="w-full sm:w-auto"
                data-testid="staff-submit"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
