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
        alt="University of Hail"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-tr from-primary/85 via-primary/40 to-transparent" />
      <div className="absolute inset-0 bg-grid opacity-40 mix-blend-overlay" />
      <div className="relative h-full flex flex-col justify-between p-10 text-white">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/20 backdrop-blur-sm ring-1 ring-white/30">
            <Building2 className="h-6 w-6" />
          </div>
          <div className="text-lg font-bold tracking-tight">University of Hail</div>
        </div>
        <div className="max-w-md space-y-4">
          <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight tracking-tight">
            {t("app_full")}
          </h1>
          <p className="text-white/85 text-base leading-relaxed">{t("tagline")}</p>
          <div className="flex gap-6 pt-4 text-sm">
            <div>
              <div className="text-2xl font-bold">120+</div>
              <div className="text-white/70">Students</div>
            </div>
            <div>
              <div className="text-2xl font-bold">15</div>
              <div className="text-white/70">Nationalities</div>
            </div>
            <div>
              <div className="text-2xl font-bold">3</div>
              <div className="text-white/70">Buildings</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
