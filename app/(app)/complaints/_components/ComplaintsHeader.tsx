"use client";

import { Button } from "@/components/ui/button";
import { Plus, Layers } from "lucide-react";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

export function ComplaintsHeader({ state }: { state: ComplaintsPageState }) {
  const { t, rows, isAdmin, setOpenCategoriesModal, setForm, categories, setOpenNew } = state;
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("complaints")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {rows.length} {t("tickets").toLowerCase()}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isAdmin && (
          <Button
            variant="outline"
            onClick={() => setOpenCategoriesModal(true)}
            className="gap-2"
            data-testid="manage-categories-btn"
          >
            <Layers className="h-4 w-4 text-primary" />
            {t("manage_categories")}
          </Button>
        )}

        <Button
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
          className="gap-2"
          data-testid="new-complaint-btn"
        >
          <Plus className="h-4 w-4" />
          {t("new_ticket")}
        </Button>
      </div>
    </div>
  );
}
