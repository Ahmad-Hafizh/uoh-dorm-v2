"use client";

import { Button } from "@/components/ui/button";
import { Download, Layers, Plus } from "lucide-react";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

export function ComplaintsHeader({ state }: { state: ComplaintsPageState }) {
  const {
    t,
    isStaff,
    isAdmin,
    handleExportCsv,
    setOpenCategoriesModal,
    setForm,
    categories,
    setOpenNew,
  } = state;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Staff Export CSV circular button */}
      {isStaff && (
        <button
          type="button"
          onClick={handleExportCsv}
          title={t("dash_export_csv")}
          aria-label={t("dash_export_csv")}
          data-testid="complaints-export-btn"
          className="grid h-10 w-10 sm:h-9 sm:w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Admin Manage Categories Pill (Admin Only) */}
      {isAdmin && (
        <button
          type="button"
          onClick={() => setOpenCategoriesModal(true)}
          data-testid="manage-categories-btn"
          className="inline-flex min-h-10 sm:h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 type-action font-semibold text-slate-700 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        >
          <Layers className="h-3.5 w-3.5 text-slate-500" />
          <span>{t("manage_categories")}</span>
        </button>
      )}

      {/* New Ticket Primary CTA Pill (Student Only — POST /api/complaints enforces STUDENT role) */}
      {!isStaff && (
        <Button
          variant="pillPrimary"
          onClick={() => {
            setForm({
              category_id: categories.find((c) => c.is_active)?.id || categories[0]?.id || "",
              title: "",
              description: "",
              location_details: "",
              priority: "MEDIUM",
              attachments: [],
            });
            setOpenNew(true);
          }}
          className="min-h-10 sm:h-9 gap-1.5 px-4 type-action font-semibold"
          data-testid="new-complaint-btn"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t("new_ticket")}</span>
        </Button>
      )}
    </div>
  );
}
