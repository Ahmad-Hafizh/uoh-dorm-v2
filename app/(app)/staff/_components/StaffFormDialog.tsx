"use client";

import { Check, Loader2, Lock, ShieldAlert, ShieldCheck, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { StaffRole } from "../_lib/types";
import { STAFF_PASSWORD_MIN_LENGTH } from "../_lib/constants";
import { StaffPageState } from "../_lib/useStaffPage";
import { ScopeMatrixEditor } from "./ScopeMatrixEditor";
import { StaffAvatar } from "./StaffAvatar";

export function StaffFormDialog({ state }: { state: StaffPageState }) {
  const {
    t,
    open,
    setOpen,
    editing,
    currentUserId,
    form,
    setForm,
    saving,
    submit,
    requestDeleteFromEdit,
  } = state;

  const isEdit = Boolean(editing);
  const isSelf = Boolean(editing && currentUserId && editing.id === currentUserId);
  const canDelete = Boolean(editing && !isSelf);
  const showScopeMatrix = form.role === "staff" && !isSelf;

  const handleOpenChange = (next: boolean) => {
    if (saving) return;
    setOpen(next);
  };

  const roleOptions: {
    value: StaffRole;
    title: string;
    description: string;
    icon: typeof User;
  }[] = [
    {
      value: "staff",
      title: t("staff"),
      description: t("staff_role_staff_desc"),
      icon: User,
    },
    {
      value: "admin",
      title: t("admin"),
      description: t("staff_role_admin_desc"),
      icon: ShieldCheck,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size={showScopeMatrix ? "xl" : "md"}
        className="gap-4 max-h-[90vh] flex flex-col"
      >
        <DialogHeader className="pe-8 shrink-0">
          <DialogTitle className="type-section-title font-bold text-slate-900">
            {isEdit ? t("staff_edit_member_title") : t("staff_add_member_title")}
          </DialogTitle>
          <DialogDescription className="type-meta text-slate-500">
            {isEdit ? t("staff_edit_dialog_desc") : t("staff_add_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={submit}
          className="space-y-4 overflow-y-auto pe-1"
          data-testid="staff-form"
        >
          {/* Edit Mode Identity Summary Card */}
          {editing && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-slate-50/70 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <StaffAvatar name={editing.name} role={editing.role} size="lg" />
                <div className="min-w-0">
                  <div className="truncate type-body font-semibold text-slate-900">
                    {editing.name}
                  </div>
                  <span
                    dir="ltr"
                    className="block truncate type-meta tabular-nums text-slate-500"
                  >
                    {editing.email}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {editing.banned && (
                  <StatusBadge tone="destructive" label={t("staff_status_suspended")} dot />
                )}
                <StatusBadge status={editing.role} dot />
              </div>
            </div>
          )}

          {/* Section 1: Account Details / Profile & Role */}
          <div className="space-y-4 rounded-2xl border border-border bg-slate-50/60 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {isEdit ? t("staff_section_profile_role") : t("staff_section_account")}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="staff-name" className="type-label font-semibold text-slate-700">
                  {t("staff_full_name")} <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="staff-name"
                  required
                  placeholder={t("staff_full_name_placeholder")}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="bg-white"
                />
              </div>

              {!isSelf && (
                <div className="space-y-1.5">
                  <Label htmlFor="staff-title" className="type-label font-semibold text-slate-700">
                    {t("staff_title_label")}
                  </Label>
                  <Input
                    id="staff-title"
                    maxLength={80}
                    placeholder={t("staff_title_placeholder")}
                    value={form.staffTitle}
                    onChange={(e) => setForm({ ...form, staffTitle: e.target.value })}
                    className="bg-white"
                  />
                </div>
              )}
            </div>

            {!isEdit && (
              <div className="space-y-1.5">
                <Label htmlFor="staff-email" className="type-label font-semibold text-slate-700">
                  {t("email")} <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="staff-email"
                  type="email"
                  dir="ltr"
                  required
                  placeholder={t("staff_email_placeholder")}
                  className="bg-white text-start tabular-nums"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label font-semibold text-slate-700">{t("role")}</span>
                {isSelf && (
                  <span className="inline-flex items-center gap-1 type-meta text-slate-500">
                    <Lock className="h-3 w-3 shrink-0" />
                    <span>{t("staff_current_account")}</span>
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label={t("role")}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                {roleOptions.map((opt) => {
                  const Icon = opt.icon;
                  const selected = form.role === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isSelf}
                      onClick={() => !isSelf && setForm({ ...form, role: opt.value })}
                      data-testid={`staff-role-option-${opt.value}`}
                      className={cn(
                        "flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected
                          ? "border-primary bg-blue-50/70 shadow-control"
                          : "border-slate-200 bg-white hover:border-slate-300",
                        isSelf && "cursor-not-allowed opacity-70",
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 type-body font-semibold text-slate-900">
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              selected ? "text-primary" : "text-slate-500",
                            )}
                          />
                          <span>{opt.title}</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors",
                            selected
                              ? "border-primary bg-primary text-white"
                              : "border-slate-300 bg-white",
                          )}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                      </div>
                      <span className="type-meta text-slate-500">{opt.description}</span>
                    </button>
                  );
                })}
              </div>

              {isSelf && (
                <p className="type-meta text-slate-500">{t("staff_self_role_locked")}</p>
              )}
            </div>
          </div>

          {/* Section 2: RBAC Permissions Matrix OR Break-Glass Admin Notice */}
          {form.role === "admin" ? (
            <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-slate-900">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="space-y-0.5">
                <div className="type-body font-semibold">
                  {t("staff_admin_breakglass_title")}
                </div>
                <p className="type-meta text-slate-600 leading-relaxed">
                  {t("staff_admin_breakglass_desc")}
                </p>
              </div>
            </div>
          ) : !isSelf ? (
            <div className="rounded-2xl border border-border bg-slate-50/60 p-4">
              <ScopeMatrixEditor
                scopes={form.staffScopes}
                onChange={(next) => setForm({ ...form, staffScopes: next })}
                disabled={saving}
              />
            </div>
          ) : null}

          {/* Section 3: Security */}
          <div className="space-y-3 rounded-2xl border border-border bg-slate-50/60 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t("staff_section_security")}
            </div>

            {isEdit && isSelf && (
              <div className="space-y-1.5">
                <Label
                  htmlFor="staff-current-password"
                  className="type-label font-semibold text-slate-700"
                >
                  {t("current_password")}
                  {form.password.length > 0 && <span className="text-rose-500"> *</span>}
                </Label>
                <PasswordInput
                  id="staff-current-password"
                  dir="ltr"
                  autoComplete="current-password"
                  required={form.password.length > 0}
                  placeholder={t("leave_blank_keep")}
                  className="bg-white text-start"
                  value={form.currentPassword}
                  onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="staff-password" className="type-label font-semibold text-slate-700">
                {!isEdit
                  ? t("staff_temp_password")
                  : isSelf
                    ? t("staff_new_password_optional")
                    : t("staff_reset_password_optional")}
                {!isEdit && <span className="text-rose-500"> *</span>}
              </Label>
              <PasswordInput
                id="staff-password"
                dir="ltr"
                autoComplete="new-password"
                required={!isEdit}
                minLength={!isEdit || form.password.length > 0 ? STAFF_PASSWORD_MIN_LENGTH : undefined}
                placeholder={isEdit ? t("leave_blank_keep") : ""}
                className="bg-white text-start"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <p className="type-meta text-slate-500">
                {!isEdit
                  ? t("staff_create_password_hint")
                  : isSelf
                    ? t("staff_self_password_hint")
                    : t("staff_reset_password_hint")}
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:order-2 sm:ms-auto sm:flex-row sm:items-center">
              <Button
                type="submit"
                variant="pillPrimary"
                disabled={saving}
                className="w-full sm:order-2 sm:w-auto"
                data-testid="staff-submit"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isEdit ? (
                  t("save_changes")
                ) : (
                  t("staff_create_account_btn")
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setOpen(false)}
                className="w-full sm:order-1 sm:w-auto"
              >
                {t("cancel")}
              </Button>
            </div>

            {canDelete && (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={requestDeleteFromEdit}
                className="w-full gap-1.5 border-rose-200 bg-rose-50/60 font-semibold text-rose-600 hover:border-rose-300 hover:bg-rose-100/80 hover:text-rose-700 sm:order-1 sm:w-auto"
                data-testid="staff-edit-delete-btn"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="sm:hidden">{t("staff_delete_account")}</span>
                <span className="hidden sm:inline">{t("delete")}</span>
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
