"use client";

export function PermissionSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/40 p-3.5 sm:p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">{title}</h3>
      <div className="divide-y divide-slate-100">{children}</div>
    </div>
  );
}
