"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { FileQuestion } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import type { AdminFormDto } from "../../_lib/types";
import { ResponsesView } from "../../_components/ResponsesView";
import { FormsPageSkeleton } from "../../_components/FormsPageSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";

export default function FormResponsesPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormsPageSkeleton maxWidth="wide" />}>
      <FormResponsesInner params={params} />
    </Suspense>
  );
}

function FormResponsesInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, hasAnyScope } = useAuth();
  const canAccess = Boolean(user && hasAnyScope(["forms:read", "forms:manage"]));
  const { t } = useI18n();
  const [form, setForm] = useState<AdminFormDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!canAccess) return;
    let active = true;
    api
      .get<AdminFormDto>(`/forms/${encodeURIComponent(id)}`)
      .then((res) => {
        if (active) {
          setForm(res.data);
          setNotFound(false);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(
            formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, user, reloadTick]);

  if (user === null) return <FormsPageSkeleton maxWidth="wide" />;
  if (!canAccess) return null;
  if (loading) return <FormsPageSkeleton maxWidth="wide" />;

  if (loadError) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-5">
        <PageHeader title={t("forms")} backHref="/forms" backLabel={t("form_back_to_forms")} />
        <ErrorState message={loadError} onRetry={retryLoad} retrying={loading} />
      </div>
    );
  }

  if (notFound || !form) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-5">
        <PageHeader title={t("forms")} backHref="/forms" backLabel={t("form_back_to_forms")} />
        <EmptyState
          icon={FileQuestion}
          title={t("form_not_found_title")}
          description={t("form_not_found_desc")}
          action={
            <Button asChild variant="pillSecondary">
              <Link href="/forms">{t("form_back_to_forms")}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return <ResponsesView form={form} />;
}
