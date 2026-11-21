import axios from "axios";
import { useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { toast } from "sonner";
import { FormRecord, BuilderQuestion } from "./types";
import { uid, toDatetimeLocal } from "./utils";

export function useFormBuilder({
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
  const { t, lang } = useI18n();
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [closesAt, setClosesAt] = useState(toDatetimeLocal(initial?.closes_at));
  const [questions, setQuestions] = useState<BuilderQuestion[]>(
    initial?.questions?.length
      ? initial.questions.map((q) => ({
          ...q,
          is_required: Boolean(q.is_required || q.required),
          required: Boolean(q.is_required || q.required),
          options: q.options || [],
        }))
      : [],
  );
  const [saving, setSaving] = useState(false);
  const addQ = () =>
    setQuestions([
      ...questions,
      { id: uid(), label: "", type: "text", required: false, is_required: false, options: [] },
    ]);
  const rmQ = (idx: number) => setQuestions(questions.filter((_, i) => i !== idx));
  const updQ = (idx: number, patch: Partial<BuilderQuestion>) =>
    setQuestions(questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (questions.length === 0) {
      toast.error(t("no_questions"));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title,
        description,
        is_active: isActive,
        closes_at: closesAt ? new Date(closesAt).toISOString() : null,
        questions: questions.map((q) => ({
          id: q.id,
          label: q.label,
          type: q.type,
          is_required: Boolean(q.is_required || q.required),
          required: Boolean(q.is_required || q.required),
          options:
            q.type === "single_choice" || q.type === "multi_choice" || q.type === "dropdown"
              ? q.options
              : null,
        })),
      };
      if (initial) await api.patch(`/forms/${initial.id}`, payload);
      else await api.post("/forms", payload);
      toast.success(t("form_saved"));
      onSaved();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  return {
    open,
    onOpenChange,
    initial,
    onSaved,
    t,
    lang,
    title,
    setTitle,
    description,
    setDescription,
    isActive,
    setIsActive,
    closesAt,
    setClosesAt,
    questions,
    setQuestions,
    saving,
    setSaving,
    addQ,
    rmQ,
    updQ,
    submit,
  };
}

export type FormBuilderState = ReturnType<typeof useFormBuilder>;
