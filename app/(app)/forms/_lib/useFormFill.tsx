import axios from "axios";
import { useEffect, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { toast } from "sonner";
import { FormRecord, Answer } from "./types";

export function useFormFill({
  form,
  onClose,
  onSubmitted,
}: {
  form: FormRecord;
  onClose(): void;
  onSubmitted(): void;
}) {
  const { t, lang } = useI18n();
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [saving, setSaving] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const isClosed = Boolean(
    form.is_closed || (form.closes_at && new Date(form.closes_at).getTime() < Date.now()),
  );
  useEffect(() => {
    if (form.my_submitted) {
      api
        .get(`/forms/${form.id}/my-response`)
        .then((r) => {
          setAnswers(r.data.answers || {});
          setIsEdit(true);
        })
        .catch(() => {});
    }
  }, [form.id, form.my_submitted]);
  const setA = (qid: string, val: Answer) => setAnswers((a) => ({ ...a, [qid]: val }));
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isClosed) {
      toast.error(t("form_closed_warning"));
      return;
    }

    // Front-end validation respecting is_required
    for (const q of form.questions) {
      const isReq = Boolean(q.is_required || q.required);
      if (isReq) {
        const v = answers[q.id];
        const empty =
          v === undefined || v === "" || v === null || (Array.isArray(v) && v.length === 0);
        if (empty) {
          toast.error(`${t("question_required")}: ${q.label}`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      await api.post(`/forms/${form.id}/responses`, { answers });
      toast.success(t("response_submitted"));
      onSubmitted();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  return {
    form,
    onClose,
    onSubmitted,
    t,
    lang,
    answers,
    setAnswers,
    saving,
    setSaving,
    isEdit,
    setIsEdit,
    isClosed,
    setA,
    submit,
  };
}

export type FormFillState = ReturnType<typeof useFormFill>;
