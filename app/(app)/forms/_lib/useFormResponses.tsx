import { useEffect, useState, useMemo } from "react";
import { api, API } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { FormRecord, FormResponse } from "./types";

export function useFormResponses({ form, onClose }: { form: FormRecord; onClose(): void }) {
  const { t, lang } = useI18n();
  const [responses, setResponses] = useState<FormResponse[]>([]);
  const [activeTab, setActiveTab] = useState("summary");
  useEffect(() => {
    api
      .get(`/forms/${form.id}/responses`)
      .then((r) => setResponses(r.data))
      .catch(() => {});
  }, [form.id]);
  const qMap = useMemo(
    () => Object.fromEntries((form.questions || []).map((q) => [q.id, q])),
    [form.questions],
  );
  const exportUrl = `${API}/forms/${form.id}/export`;
  // Compute distribution data for choice questions
  const summaries = useMemo(() => {
    return form.questions.map((q) => {
      const isChoice =
        q.type === "single_choice" || q.type === "multi_choice" || q.type === "dropdown";

      if (!isChoice) {
        // Collect text responses
        const entries = responses
          .map((r) => ({ user: r.user_name, val: r.answers[q.id] }))
          .filter((e) => e.val != null && e.val !== "");
        return {
          question: q,
          isChoice: false,
          totalAnswered: entries.length,
          entries,
        };
      }

      // Count occurrences
      const counts: Record<string, number> = {};
      for (const opt of q.options || []) {
        counts[opt] = 0;
      }
      let totalPicks = 0;

      for (const r of responses) {
        const a = r.answers[q.id];
        if (Array.isArray(a)) {
          for (const item of a) {
            counts[item] = (counts[item] || 0) + 1;
            totalPicks++;
          }
        } else if (a && typeof a === "string") {
          counts[a] = (counts[a] || 0) + 1;
          totalPicks++;
        }
      }

      const chartData = Object.entries(counts).map(([name, count]) => ({
        name,
        count,
        percent: responses.length > 0 ? Math.round((count / responses.length) * 100) : 0,
      }));

      return {
        question: q,
        isChoice: true,
        totalPicks,
        chartData,
      };
    });
  }, [form.questions, responses]);

  return {
    form,
    onClose,
    t,
    lang,
    responses,
    setResponses,
    activeTab,
    setActiveTab,
    qMap,
    exportUrl,
    summaries,
  };
}

export type FormResponsesState = ReturnType<typeof useFormResponses>;
