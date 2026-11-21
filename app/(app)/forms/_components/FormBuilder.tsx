"use client";

import { Dialog } from "@/components/ui/dialog";
import { FormRecord } from "../_lib/types";
import { useFormBuilder } from "../_lib/useFormBuilder";
import { FormBuilderContent } from "./FormBuilderContent";

export function FormBuilder({
  open,
  onOpenChange,
  initial,
  onSaved,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  initial: FormRecord | null;
  onSaved(): void;
}) {
  const state = useFormBuilder({ open, onOpenChange, initial, onSaved });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <FormBuilderContent state={state} />
    </Dialog>
  );
}
