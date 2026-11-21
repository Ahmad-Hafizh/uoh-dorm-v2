"use client";

import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
  const { visibleDocUpdates, t, extraDocCount, lang } = state;
  return (
    <>
      {visibleDocUpdates.length > 0 && (
        <div className="space-y-2.5" data-testid="document-updates-banner">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <FileText className="h-3.5 w-3.5 text-primary" />
              <span>{t("document_updates_title")}</span>
              {data.documents_unread_count ? (
                <Badge className="bg-red-500 text-white hover:bg-red-500 text-[10px] px-1.5 py-0 h-4">
                  {data.documents_unread_count} {t("new_badge")}
                </Badge>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {extraDocCount > 0 && (
                <span className="text-[11px] font-medium text-slate-600 bg-slate-100 rounded-full px-2 py-0.5 tabular-nums">
                  {lang === "ar" ? `+${extraDocCount} طلبات أخرى` : `+${extraDocCount} more`}
                </span>
              )}
              <Link href="/documents">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-primary hover:text-primary/80 px-2"
                >
                  {t("view_all_documents")} →
                </Button>
              </Link>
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
