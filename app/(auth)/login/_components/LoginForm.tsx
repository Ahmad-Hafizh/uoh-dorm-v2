"use client";

import { LogIn, Globe, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
    <div className="flex flex-col justify-center px-6 sm:px-14 py-10 relative">
      {/* Language switcher */}
      <div className="absolute top-6 end-6">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              data-testid="login-lang-switcher"
            >
              <Globe className="h-4 w-4" />
              <span className="text-xs font-semibold">{lang.toUpperCase()}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setLang("en")}>English</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLang("ar")}>العربية</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mx-auto w-full max-w-md space-y-8">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-primary text-primary-foreground font-bold">
            H
          </div>
          <div>
            <div className="text-sm font-bold">{t("app_name")}</div>
            <div className="text-xs text-muted-foreground">{t("tagline")}</div>
          </div>
        </div>

        <div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            {t("login_title")}
          </h2>
          <p className="text-muted-foreground mt-2">{t("login_subtitle")}</p>
        </div>

        {/* Login form */}
        <form onSubmit={submit} className="space-y-4" data-testid="login-form">
          <div className="space-y-2">
            <Label htmlFor="email">{t("login_identifier")}</Label>
            <Input
              id="email"
              type="text"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="login-email"
              className="h-11"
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
              className="h-11"
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 gap-2"
            data-testid="login-submit"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                {t("sign_in")}
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
