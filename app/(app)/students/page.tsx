"use client";

import { Card } from "@/components/ui/card";
import { useStudentsPage } from "./_lib/useStudentsPage";
import { StudentsHeader } from "./_components/StudentsHeader";
import { StudentsFilterTabs } from "./_components/StudentsFilterTabs";
import { StudentsTableHead } from "./_components/StudentsTableHead";
import { StudentsTableRows } from "./_components/StudentsTableRows";
import { ResidenceStatusDialog } from "./_components/ResidenceStatusDialog";
import { ProgramsDialog } from "./_components/ProgramsDialog";
import { ProgramFormDialog } from "./_components/ProgramFormDialog";
import { StudentsPageSkeleton } from "./_components/StudentsPageSkeleton";

export default function StudentsPage() {
  const state = useStudentsPage();
  if (!state.loaded) return <StudentsPageSkeleton />;
  const { sorted, t } = state;
  return (
    <div className="space-y-6" data-testid="students-page">
      <StudentsHeader state={state} />

      {/* Filter Tabs, Search & Sort Toolbar */}
      <StudentsFilterTabs state={state} />

      {/* Students Data Table */}
      <Card className="border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <StudentsTableHead state={state} />
            <tbody>
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    {t("no_data")}
                  </td>
                </tr>
              )}
              <StudentsTableRows state={state} />
            </tbody>
          </table>
        </div>
      </Card>

      {/* Quick Residence Status Change Modal */}
      <ResidenceStatusDialog state={state} />

      {/* Manage Study Programs Modal (Admin only) */}
      <ProgramsDialog state={state} />

      {/* Add / Edit Single Program Sub-Dialog */}
      <ProgramFormDialog state={state} />
    </div>
  );
}
