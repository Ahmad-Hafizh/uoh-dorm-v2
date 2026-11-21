"use client";

import { useLoginPage } from "./_lib/useLoginPage";
import { LoginHero } from "./_components/LoginHero";
import { LoginForm } from "./_components/LoginForm";

export default function LoginPage() {
  const state = useLoginPage();
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* ── Visual / hero side ─────────────────────────────── */}
      <LoginHero state={state} />

      {/* ── Form side ──────────────────────────────────────── */}
      <LoginForm state={state} />
    </div>
  );
}
