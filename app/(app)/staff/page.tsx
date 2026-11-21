"use client";

import { useStaffPage } from "./_lib/useStaffPage";
import { StaffHeader } from "./_components/StaffHeader";
import { StaffTable } from "./_components/StaffTable";
import { StaffPageSkeleton } from "./_components/StaffPageSkeleton";

export default function StaffPage() {
  const state = useStaffPage();
  if (!state.loaded) return <StaffPageSkeleton />;
  return (
    <div className="space-y-6" data-testid="staff-page">
      <StaffHeader state={state} />

      <StaffTable state={state} />
    </div>
  );
}
