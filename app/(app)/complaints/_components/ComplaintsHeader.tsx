"use client";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Plus, Layers } from "lucide-react";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

export function ComplaintsHeader({ state }: { state: ComplaintsPageState }) {
  const { t, rows, isAdmin, setOpenCategoriesModal, setForm, categories, setOpenNew } = state;

  return (
    <PageHeader
      title={t("complaints")}
      subtitle={
        <span className="tabular-nums">
          {rows.length} {t("tickets").toLowerCase()}
        </span>
      }
      actions={
        <>
          {isAdmin && (
            <Button
              variant="pillSecondary"
              onClick={() => setOpenCategoriesModal(true)}
              className="w-full sm:w-auto gap-1.5"
              data-testid="manage-categories-btn"
            >
              <Layers className="h-3.5 w-3.5 text-primary" />
              <span>{t("manage_categories")}</span>
            </Button>
          )}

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
            className="w-full sm:w-auto gap-1.5"
            data-testid="new-complaint-btn"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t("new_ticket")}</span>
          </Button>
        </>
      }
    />
  );
}
