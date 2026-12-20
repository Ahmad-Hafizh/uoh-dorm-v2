"use client";

import { Suspense } from "react";
import { useLoginPage } from "./_lib/useLoginPage";
import { LoginHero } from "./_components/LoginHero";
import { LoginForm } from "./_components/LoginForm";

function LoginContent() {
  const state = useLoginPage();
  return (
    <div className="min-h-dvh grid lg:grid-cols-2 bg-background">
      {/* ── Visual / hero side ─────────────────────────────── */}
      <LoginHero state={state} />

      {/* ── Form side ──────────────────────────────────────── */}
      <LoginForm state={state} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}
