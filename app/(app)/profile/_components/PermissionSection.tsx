"use client";

export function PermissionSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2 border border-slate-100 rounded-lg p-3.5 bg-white">
      <h5 className="text-xs font-semibold uppercase tracking-wider text-primary">{title}</h5>
      <div className="divide-y divide-slate-100">{children}</div>
    </div>
  );
}
