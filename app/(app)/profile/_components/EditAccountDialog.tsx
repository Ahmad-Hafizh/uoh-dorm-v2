"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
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
    lang,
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
          <DialogTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4 text-primary" />
            <span>{lang === "ar" ? "تعديل بيانات الحساب" : t("edit_account")}</span>
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submitAccountEdit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label className="text-xs">{lang === "ar" ? "الاسم الكامل" : t("name")}</Label>
            <Input
              required
              value={accountForm.name}
              onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("change_password")}</Label>
            <PasswordInput
              placeholder={t("leave_blank_keep")}
              value={accountForm.password}
              onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
            />
          </div>
          {accountForm.password && (
            <div className="space-y-1.5">
              <Label className="text-xs">
                {lang === "ar" ? "كلمة المرور الحالية" : "Current Password"}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <PasswordInput
                required
                value={accountForm.currentPassword}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, currentPassword: e.target.value })
                }
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAccountModalOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={savingAccount}>
              {savingAccount ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
