"use client";

import { Building2 } from "lucide-react";
import { HERO_IMAGE } from "../_lib/constants";
import { LoginPageState } from "../_lib/useLoginPage";

export function LoginHero({ state }: { state: LoginPageState }) {
  const { t } = state;
  return (
    <div className="relative hidden lg:block overflow-hidden">
      <img
        src={HERO_IMAGE}
        alt={t("university_of_hail")}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-tr from-primary/85 via-primary/40 to-transparent" />
      <div className="absolute inset-0 bg-grid opacity-40 mix-blend-overlay" />
      <div className="relative h-full flex flex-col justify-between p-10 text-white">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white/20 backdrop-blur-sm ring-1 ring-white/30">
            <Building2 className="h-6 w-6" />
          </div>
          <div className="text-lg font-bold tracking-tight">{t("university_of_hail")}</div>
        </div>
        <div className="max-w-md space-y-4">
          <h2 className="text-4xl sm:text-5xl font-extrabold leading-tight tracking-tight">
            {t("app_full")}
          </h2>
          <p className="text-white/85 text-base leading-relaxed">{t("tagline")}</p>
          <div className="flex gap-6 pt-4 text-sm">
            <div>
              <div dir="ltr" className="text-2xl font-bold tabular-nums">
                120+
              </div>
              <div className="text-white/75">{t("login_stat_students")}</div>
            </div>
            <div>
              <div dir="ltr" className="text-2xl font-bold tabular-nums">
                15
              </div>
              <div className="text-white/75">{t("login_stat_nationalities")}</div>
            </div>
            <div>
              <div dir="ltr" className="text-2xl font-bold tabular-nums">
                3
              </div>
              <div className="text-white/75">{t("login_stat_buildings")}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
