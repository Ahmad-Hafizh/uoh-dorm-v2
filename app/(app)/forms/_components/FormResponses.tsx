"use client";

import { Dialog } from "@/components/ui/dialog";
import { FormRecord } from "../_lib/types";
import { useFormResponses } from "../_lib/useFormResponses";
import { FormResponsesContent } from "./FormResponsesContent";

export function FormResponses({ form, onClose }: { form: FormRecord; onClose(): void }) {
  const state = useFormResponses({ form, onClose });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <FormResponsesContent state={state} />
    </Dialog>
  );
}
