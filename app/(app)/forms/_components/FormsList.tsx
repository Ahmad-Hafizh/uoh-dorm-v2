"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ClipboardList,
  Trash2,
  Pencil,
  MessageSquare,
  Check,
  X,
  FileEdit,
  Copy,
  Clock,
} from "lucide-react";
import { FormsPageState } from "../_lib/useFormsPage";

export function FormsList({ state }: { state: FormsPageState }) {
  const {
    rows,
    t,
    lang,
    user,
    isStaff,
    setOpenFill,
    setOpenResponses,
    clone,
    openEdit,
    toggleActive,
    del,
  } = state;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {rows.length === 0 && (
        <Card className="p-10 border-slate-200 text-center text-muted-foreground border-dashed col-span-full">
          <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-50" />
          {t("no_data")}
        </Card>
      )}
      {rows.map((f) => {
        const isClosed = Boolean(
          f.is_closed || (f.closes_at && new Date(f.closes_at).getTime() < Date.now()),
        );
        return (
          <Card
            key={f.id}
            className={`p-5 border-slate-200 hover:border-primary/40 transition-colors ${
              !f.is_active || isClosed ? "opacity-75 bg-slate-50/50" : ""
            }`}
            data-testid={`form-card-${f.id}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {!f.is_active ? (
                    <Badge className="bg-slate-100 text-slate-700 hover:bg-slate-100 text-[10px]">
                      {t("form_closed")}
                    </Badge>
                  ) : isClosed ? (
                    <Badge variant="destructive" className="text-[10px]">
                      {t("form_closed")}
                    </Badge>
                  ) : (
                    <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[10px]">
                      {t("form_active")}
                    </Badge>
                  )}

                  {f.my_submitted && (
                    <Badge className="bg-primary/10 text-primary hover:bg-primary/15 text-[10px] gap-1">
                      <Check className="h-3 w-3" />
                      {t("submitted")}
                    </Badge>
                  )}

                  {f.closes_at && (
                    <Badge
                      variant="outline"
                      className="text-[10px] gap-1 font-mono text-muted-foreground"
                    >
                      <Clock className="h-3 w-3" />
                      {new Date(f.closes_at).toLocaleDateString(lang === "ar" ? "ar-SA" : "en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Badge>
                  )}
                </div>

                <h3 className="text-lg font-semibold mt-2 text-slate-900">{f.title}</h3>
                {f.description && (
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed line-clamp-2">
                    {f.description}
                  </p>
                )}
                <div className="text-[11px] text-muted-foreground mt-2 tabular-nums flex items-center gap-3">
                  <span>
                    {f.questions?.length || 0} {t("form_questions").toLowerCase()}
                  </span>
                  <span>·</span>
                  <span>
                    {f.response_count || 0} {t("responses_count")}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!isStaff && (
                <Button
                  size="sm"
                  disabled={isClosed}
                  onClick={() => setOpenFill(f)}
                  className="gap-1.5"
                  data-testid={`fill-form-${f.id}`}
                >
                  <FileEdit className="h-3.5 w-3.5" />
                  {isClosed
                    ? t("form_closed")
                    : f.my_submitted
                      ? t("edit_response")
                      : t("fill_form")}
                </Button>
              )}
              {isStaff && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOpenResponses(f)}
                    className="gap-1.5"
                    data-testid={`view-responses-${f.id}`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> {t("view_responses")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => clone(f)}
                    title={t("clone_form")}
                    data-testid={`clone-form-${f.id}`}
                  >
                    <Copy className="h-3.5 w-3.5 text-slate-600 hover:text-primary" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openEdit(f)}
                    data-testid={`edit-form-${f.id}`}
                  >
                    <Pencil className="h-3.5 w-3.5 text-slate-600" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => toggleActive(f)}
                    title={f.is_active ? t("form_closed") : t("form_active")}
                    data-testid={`toggle-form-${f.id}`}
                  >
                    {f.is_active ? (
                      <X className="h-3.5 w-3.5 text-slate-600" />
                    ) : (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                  </Button>
                  {user && user.role === "admin" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => del(f.id)}
                      data-testid={`delete-form-${f.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
