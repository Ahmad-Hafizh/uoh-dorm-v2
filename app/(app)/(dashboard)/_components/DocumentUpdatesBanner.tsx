"use client";

import { ArrowRight, FileText } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DashboardData } from "../_lib/studentDashboard";
import { StudentDashboardState } from "../_lib/useStudentDashboard";
import { DocumentUpdatesList } from "./DocumentUpdatesList";

export function DocumentUpdatesBanner({
  state,
  data,
}: {
  state: StudentDashboardState;
  data: DashboardData;
}) {
  const { visibleDocUpdates, t, extraDocCount } = state;
  return (
    <>
      {visibleDocUpdates.length > 0 && (
        <div className="space-y-2.5" data-testid="document-updates-banner">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <FileText className="h-3.5 w-3.5 text-primary" />
              <span>{t("document_updates_title")}</span>
              {data.documents_unread_count ? (
                <StatusBadge
                  tone="destructive"
                  label={`${data.documents_unread_count} ${t("new_badge")}`}
                  className="tabular-nums"
                />
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {extraDocCount > 0 && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                  {t("more_requests_count").replace("{count}", String(extraDocCount))}
                </span>
              )}
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-8 gap-1 px-2 text-xs font-semibold text-primary hover:text-primary-hover"
              >
                <Link href="/documents">
                  <span>{t("view_all_documents")}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid gap-2.5">
            <DocumentUpdatesList state={state} />
          </div>
        </div>
      )}
    </>
  );
}
