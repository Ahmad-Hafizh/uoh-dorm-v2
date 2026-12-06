"use client";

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
  DialogFooter,
} from "@/components/ui/dialog";
import { KeyRound, Loader2 } from "lucide-react";
import { ProfilePageState } from "../_lib/useProfilePage";

export function EditAccountDialog({ state }: { state: ProfilePageState }) {
  const {
    accountModalOpen,
    setAccountModalOpen,
    t,
    submitAccountEdit,
    accountForm,
    setAccountForm,
    savingAccount,
  } = state;

  return (
    <Dialog open={accountModalOpen} onOpenChange={setAccountModalOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="h-4 w-4 text-primary shrink-0" />
            <span>{t("edit_account")}</span>
          </DialogTitle>
          <DialogDescription>{t("profile_edit_account_dialog_desc")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submitAccountEdit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">{t("full_name")}</Label>
            <Input
              required
              value={accountForm.name}
              onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">{t("change_password")}</Label>
            <PasswordInput
              dir="ltr"
              className="text-start"
              placeholder={t("leave_blank_keep")}
              value={accountForm.password}
              onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
            />
          </div>
          {accountForm.password && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                {t("current_password")} <span className="text-rose-600">*</span>
              </Label>
              <PasswordInput
                required
                dir="ltr"
                className="text-start"
                value={accountForm.currentPassword}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, currentPassword: e.target.value })
                }
              />
            </div>
          )}
          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAccountModalOpen(false)}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={savingAccount}
              className="w-full sm:w-auto"
            >
              {savingAccount ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
