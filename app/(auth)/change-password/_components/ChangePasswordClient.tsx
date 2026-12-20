"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Globe, KeyRound, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/context/I18nContext";
import { api, formatApiError } from "@/lib/api";
import { signOut } from "@/lib/auth-client";
import { withCallbackUrl } from "@/lib/callback-url";

/**
 * Change password form client component. Preserves `callbackUrl` so deep links survive the
 * mandatory password-change + re-login cycle.
 */
export function ChangePasswordClient({ callbackUrl }: { callbackUrl: string }) {
  const { t, lang, setLang } = useI18n();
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
      toast.success(t("password_changed"), {
        description: t("password_changed_relogin_desc"),
      });
      // Server already revoked the session; also clear the client-side Better Auth store.
      await signOut().catch(() => {});
      router.replace(withCallbackUrl("/login", callbackUrl));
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
    router.replace(withCallbackUrl("/login", callbackUrl));
    router.refresh();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Language Switcher Bar */}
      <div className="mx-auto flex w-full max-w-md justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="pillSecondary"
              className="min-h-10 sm:h-9 gap-1.5"
              aria-label={t("language")}
              data-testid="change-password-lang-switcher"
            >
              <Globe className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-semibold">{lang.toUpperCase()}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-2xl">
            <DropdownMenuItem onClick={() => setLang("en")}>English</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLang("ar")}>العربية</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-1 items-center justify-center py-6">
        <Card className="w-full max-w-md rounded-card border-border-subtle p-6 sm:p-8 shadow-card space-y-6">
          <div className="space-y-2">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-primary">
              <KeyRound className="h-5 w-5" />
            </div>
            <h1 className="type-page-title font-bold tracking-tight text-slate-900">
              {t("change_password_title")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">{t("change_password_first_login")}</p>
          </div>

          <form onSubmit={submit} className="space-y-4" data-testid="change-password-form">
            <div className="space-y-2">
              <Label htmlFor="current-password">{t("current_password")}</Label>
              <PasswordInput
                id="current-password"
                required
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">{t("new_password")}</Label>
              <PasswordInput
                id="new-password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">{t("confirm_password")}</Label>
              <PasswordInput
                id="confirm-password"
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button
              type="submit"
              disabled={saving || !!error || !current || !next || !confirm}
              className="w-full min-h-10"
              data-testid="change-password-submit"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
            </Button>
          </form>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={logout}
            className="w-full min-h-10 sm:h-9 gap-2 text-slate-600 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4 rtl-flip" />
            <span>{t("sign_out")}</span>
          </Button>
        </Card>
      </div>
    </div>
  );
}
