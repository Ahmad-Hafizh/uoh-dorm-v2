"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { KeyRound, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/context/I18nContext";
import { api, formatApiError } from "@/lib/api";
import { authClient, signOut } from "@/lib/auth-client";

/**
 * Change password. Accounts created with an initial password (students) are sent here by
 * proxy.ts until they set their own; anyone signed in can also use it.
 */
export default function ChangePasswordPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const error =
    next && next.length < 8
      ? t("password_min_length")
      : confirm && next !== confirm
        ? t("passwords_dont_match")
        : next && next === current
          ? t("password_must_differ")
          : null;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (error) return;
    setSaving(true);
    try {
      await api.post("/account/change-password", {
        currentPassword: current,
        newPassword: next,
      });
      toast.success(t("password_changed"));
      // Refresh the client session (no longer flagged); the response already rewrote the
      // session cookie cache, so proxy.ts lets the next navigation through.
      await authClient.getSession({ query: { disableCookieCache: true } });
      router.replace("/");
      router.refresh();
    } catch (err) {
      toast.error(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4 py-10">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-primary/10 text-primary">
            <KeyRound className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{t("change_password_title")}</h1>
          <p className="text-sm text-muted-foreground">{t("change_password_first_login")}</p>
        </div>

        <form onSubmit={submit} className="space-y-4" data-testid="change-password-form">
          <div className="space-y-2">
            <Label htmlFor="current-password">{t("current_password")}</Label>
            <Input
              id="current-password"
              type="password"
              required
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password">{t("new_password")}</Label>
            <Input
              id="new-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">{t("confirm_password")}</Label>
            <Input
              id="confirm-password"
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-11"
            />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button
            type="submit"
            disabled={saving || !!error || !current || !next || !confirm}
            className="w-full h-11"
            data-testid="change-password-submit"
          >
            {saving ? "…" : t("save")}
          </Button>
        </form>

        <Button variant="ghost" size="sm" onClick={logout} className="w-full gap-2">
          <LogOut className="h-4 w-4" />
          {t("sign_out")}
        </Button>
      </Card>
    </div>
  );
}
