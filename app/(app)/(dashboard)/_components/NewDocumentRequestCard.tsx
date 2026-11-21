"use client";

import { Card } from "@/components/ui/card";
import { CheckCircle2, Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DashboardData } from "../_lib/studentDashboard";
import { StudentDashboardState } from "../_lib/useStudentDashboard";

export function NewDocumentRequestCard({
  state,
  data,
}: {
  state: StudentDashboardState;
  data: DashboardData;
}) {
  const { visibleDocUpdates, lang, t } = state;
  return (
    <>
      {visibleDocUpdates.length === 0 &&
        (!data.active_permissions || data.active_permissions.length === 0) && (
          <Card className="p-6 border-slate-200 text-center space-y-3 shadow-sm bg-slate-50/50">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                {lang === "ar"
                  ? "لا توجد طلبات معلقة أو أذونات نشطة"
                  : "No pending requests or active leaves"}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                {lang === "ar"
                  ? "جميع معاملاتك ووثائقك محدثة بالكامل."
                  : "All your requests and document submissions are up to date."}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <Link href="/documents">
                <Button size="sm" variant="outline" className="text-xs h-7 gap-1">
                  <Plus className="h-3 w-3" />
                  <span>{t("new_document_request")}</span>
                </Button>
              </Link>
              <Link href="/permissions">
                <Button size="sm" variant="outline" className="text-xs h-7 gap-1">
                  <Plus className="h-3 w-3" />
                  <span>{t("new_permission")}</span>
                </Button>
              </Link>
            </div>
          </Card>
        )}
    </>
  );
}
