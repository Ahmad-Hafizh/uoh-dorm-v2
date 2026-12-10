"use client";

import { Loader2 } from "lucide-react";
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
import { ProfilePageState } from "../_lib/useProfilePage";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = Array.from(parts[0])[0] ?? "";
  const last = Array.from(parts[parts.length - 1])[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

export function EditAccountDialog({ state }: { state: ProfilePageState }) {
  const {
    accountModalOpen,
    setAccountModalOpen,
    t,
    displayName,
    displayEmail,
    submitAccountEdit,
    accountForm,
    setAccountForm,
    savingAccount,
  } = state;

  const handleOpenChange = (next: boolean) => {
    if (savingAccount) return;
    setAccountModalOpen(next);
  };

  return (
    <Dialog open={accountModalOpen} onOpenChange={handleOpenChange}>
      <DialogContent size="md" className="gap-4">
        <DialogHeader className="pe-8">
          <DialogTitle className="type-section-title font-bold text-slate-900">
            {t("edit_account")}
          </DialogTitle>
          <DialogDescription className="type-meta text-slate-500">
            {t("profile_edit_account_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submitAccountEdit} className="space-y-4">
          {/* Badge-free Account Summary Strip */}
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-slate-50/70 p-3.5">
            <div
              aria-hidden="true"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-blue-200/80 bg-blue-50 text-xs font-bold text-primary select-none"
            >
              {getInitials(displayName || "")}
            </div>
            <div className="min-w-0">
              <div className="truncate type-body font-semibold text-slate-900">
                {displayName}
              </div>
              {displayEmail && (
                <span
                  dir="ltr"
                  className="block truncate type-meta tabular-nums text-slate-500"
                >
                  {displayEmail}
                </span>
              )}
            </div>
          </div>

          {/* Section 1: Account */}
          <div className="space-y-3 rounded-2xl border border-border bg-slate-50/60 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t("profile_section_account")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-account-name" className="type-label font-semibold text-slate-700">
                {t("full_name")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="profile-account-name"
                required
                value={accountForm.name}
                onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                className="bg-white"
              />
            </div>
          </div>

          {/* Section 2: Security */}
          <div className="space-y-3 rounded-2xl border border-border bg-slate-50/60 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t("staff_section_security")}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="profile-current-password"
                  className="type-label font-semibold text-slate-700"
                >
                  {t("current_password")}
                  {accountForm.password && <span className="text-rose-500"> *</span>}
                </Label>
                <PasswordInput
                  id="profile-current-password"
                  dir="ltr"
                  autoComplete="current-password"
                  required={Boolean(accountForm.password)}
                  placeholder={t("leave_blank_keep")}
                  className="bg-white text-start"
                  value={accountForm.currentPassword}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, currentPassword: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="profile-new-password"
                  className="type-label font-semibold text-slate-700"
                >
                  {t("new_password")}
                </Label>
                <PasswordInput
                  id="profile-new-password"
                  dir="ltr"
                  autoComplete="new-password"
                  minLength={accountForm.password ? 8 : undefined}
                  placeholder={t("leave_blank_keep")}
                  className="bg-white text-start"
                  value={accountForm.password}
                  onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                />
              </div>
            </div>

            <p className="type-meta text-slate-500">{t("staff_self_password_hint")}</p>
          </div>

          {/* Footer */}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={savingAccount}
              className="w-full sm:order-2 sm:w-auto"
            >
              {savingAccount ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                t("save_changes")
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={savingAccount}
              onClick={() => setAccountModalOpen(false)}
              className="w-full sm:order-1 sm:w-auto"
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
