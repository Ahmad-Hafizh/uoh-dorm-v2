"use client";

import { Dialog } from "@/components/ui/dialog";
import { FormRecord } from "../_lib/types";
import { useFormFill } from "../_lib/useFormFill";
import { FormFillContent } from "./FormFillContent";

export function FormFill({
  form,
  onClose,
  onSubmitted,
}: {
  form: FormRecord;
  onClose(): void;
  onSubmitted(): void;
}) {
  const state = useFormFill({ form, onClose, onSubmitted });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <FormFillContent state={state} />
    </Dialog>
  );
}
