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
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Loader2 } from "lucide-react";
import { StaffPageState } from "../_lib/useStaffPage";

export function StaffHeader({ state }: { state: StaffPageState }) {
  const { t, rows, open, setOpen, openNew, editing, submit, form, setForm, saving } = state;
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {t("staff_management")}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {rows.length} {t("staff_management").toLowerCase()}
        </p>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button onClick={openNew} className="gap-2" data-testid="add-staff-btn">
            <Plus className="h-4 w-4" /> {t("add_staff")}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? t("edit") : t("add_staff")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4 pt-2" data-testid="staff-form">
            {!editing && (
              <div className="space-y-1.5">
                <Label>{t("email")}</Label>
                <Input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>{t("name")}</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("role")}</Label>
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
              <Label>{editing ? t("change_password") : t("password")}</Label>
              <PasswordInput
                required={!editing}
                placeholder={editing ? t("leave_blank_keep") : ""}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={saving} data-testid="staff-submit">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
