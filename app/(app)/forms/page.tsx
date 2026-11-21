"use client";

import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useFormsPage } from "./_lib/useFormsPage";
import { FormsList } from "./_components/FormsList";
import { FormBuilder } from "./_components/FormBuilder";
import { FormFill } from "./_components/FormFill";
import { FormResponses } from "./_components/FormResponses";
import { FormsPageSkeleton } from "./_components/FormsPageSkeleton";

export default function FormsPage() {
  const state = useFormsPage();
  if (!state.loaded) return <FormsPageSkeleton />;
  const {
    t,
    rows,
    isStaff,
    openNew,
    openBuilder,
    setOpenBuilder,
    editing,
    setEditing,
    load,
    openFill,
    setOpenFill,
    openResponses,
    setOpenResponses,
  } = state;
  return (
    <div className="space-y-6" data-testid="forms-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("forms")}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {rows.length} {t("forms").toLowerCase()}
          </p>
        </div>
        {isStaff && (
          <Button onClick={openNew} className="gap-2" data-testid="new-form-btn">
            <Plus className="h-4 w-4" /> {t("new_form")}
          </Button>
        )}
      </div>

      <FormsList state={state} />

      {openBuilder && (
        <FormBuilder
          open={openBuilder}
          onOpenChange={setOpenBuilder}
          initial={editing}
          onSaved={() => {
            setOpenBuilder(false);
            setEditing(null);
            load();
          }}
        />
      )}
      {openFill && (
        <FormFill
          form={openFill}
          onClose={() => setOpenFill(null)}
          onSubmitted={() => {
            setOpenFill(null);
            load();
          }}
        />
      )}
      {openResponses && (
        <FormResponses form={openResponses} onClose={() => setOpenResponses(null)} />
      )}
    </div>
  );
}
