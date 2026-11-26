"use client";

import { Suspense, use, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { AdminFormDto } from "../../_lib/types";
import { ResponsesView } from "../../_components/ResponsesView";
import { FormsPageSkeleton } from "../../_components/FormsPageSkeleton";

export default function FormResponsesPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FormsPageSkeleton />}>
      <FormResponsesInner params={params} />
    </Suspense>
  );
}

function FormResponsesInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const [form, setForm] = useState<AdminFormDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!user || (user.role !== "admin" && user.role !== "staff")) return;
    let active = true;
    api
      .get<AdminFormDto>(`/forms/${encodeURIComponent(id)}`)
      .then((res) => {
        if (active) setForm(res.data);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, user]);

  if (!user || (user.role !== "admin" && user.role !== "staff")) return null;
  if (loading) return <FormsPageSkeleton />;
  if (notFound || !form) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Form not found.</div>;
  }
  return <ResponsesView form={form} />;
}
