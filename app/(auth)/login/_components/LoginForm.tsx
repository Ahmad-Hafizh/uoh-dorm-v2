"use client";

import { Building2, Globe, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LoginPageState } from "../_lib/useLoginPage";

export function LoginForm({ state }: { state: LoginPageState }) {
  const { lang, setLang, t, setEmail, setPassword, submit, email, password, loading } = state;

  return (
    <div className="flex min-h-dvh flex-col px-4 py-6 sm:px-10 sm:py-8">
      {/* Safe top bar (mobile brand + language switcher, zero overlap on short/narrow screens) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 lg:hidden min-w-0">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-primary-cta">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">{t("app_name")}</div>
            <div className="truncate text-xs text-slate-500">{t("university_of_hail")}</div>
          </div>
        </div>

        <div className="ms-auto shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="pillSecondary"
                className="min-h-10 sm:h-9 gap-1.5"
                aria-label={t("language")}
                data-testid="login-lang-switcher"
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
      </div>

      {/* Centered v2 Form Card */}
      <div className="flex flex-1 items-center justify-center py-8">
        <Card className="w-full max-w-md rounded-card border-border-subtle p-6 sm:p-8 shadow-card space-y-6">
          <div className="space-y-1">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-slate-900">
              {t("login_title")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">{t("login_subtitle")}</p>
          </div>

          <form onSubmit={submit} className="space-y-4" data-testid="login-form">
            <div className="space-y-2">
              <Label htmlFor="email">{t("login_identifier")}</Label>
              <Input
                id="email"
                type="text"
                dir="ltr"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="login-email"
                className="text-start"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t("password")}</Label>
              <PasswordInput
                id="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="login-password"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full min-h-10 gap-2"
              data-testid="login-submit"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <LogIn className="h-4 w-4 rtl-flip" />
                  <span>{t("sign_in")}</span>
                </>
              )}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
