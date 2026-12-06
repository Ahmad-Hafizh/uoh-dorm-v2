"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Trash2, Pencil, ShieldCheck, Plus } from "lucide-react";
import { StaffPageState } from "../_lib/useStaffPage";

function formatCreatedDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toISOString().split("T")[0];
}

export function StaffTable({ state }: { state: StaffPageState }) {
  const { t, rows, me, openNew, openEdit, requestDelete } = state;

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title={t("staff_empty_title")}
        description={t("staff_empty_desc")}
        action={
          <Button type="button" variant="pillPrimary" onClick={openNew} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            <span>{t("add_staff")}</span>
          </Button>
        }
      />
    );
  }

  return (
    <>
      {/* Desktop Table (md and up) */}
      <Card className="hidden md:block overflow-hidden">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("email")}</TableHead>
              <TableHead>{t("role")}</TableHead>
              <TableHead>{t("created_at")}</TableHead>
              <TableHead className="text-end">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const isSelf = r.id === (me || null)?.id;
              const editLabel = t("staff_edit_action").replace("{name}", r.name);
              const deleteLabel = t("staff_delete_action").replace("{name}", r.name);
              const createdDate = formatCreatedDate(r.created_at);

              return (
                <TableRow key={r.id} data-testid={`staff-row-${r.id}`}>
                  <TableCell className="font-medium text-slate-900">
                    <div className="flex items-center gap-2.5">
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">{r.name}</div>
                        {isSelf && (
                          <div className="text-[11px] font-medium text-primary">
                            {t("self_row_hint")}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span dir="ltr" className="inline-block tabular-nums text-slate-500">
                      {r.email}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.role} />
                  </TableCell>
                  <TableCell>
                    <span dir="ltr" className="inline-block tabular-nums text-slate-500">
                      {createdDate}
                    </span>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(r)}
                        aria-label={editLabel}
                        title={editLabel}
                        className="text-slate-600 hover:text-slate-900"
                        data-testid={`edit-staff-${r.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {!isSelf && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => requestDelete(r)}
                          aria-label={deleteLabel}
                          title={deleteLabel}
                          data-testid={`delete-staff-${r.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* Mobile Stacked Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {rows.map((r) => {
          const isSelf = r.id === (me || null)?.id;
          const editLabel = t("staff_edit_action").replace("{name}", r.name);
          const deleteLabel = t("staff_delete_action").replace("{name}", r.name);
          const createdDate = formatCreatedDate(r.created_at);

          return (
            <Card key={r.id} className="p-4 space-y-3" data-testid={`staff-card-${r.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">{r.name}</div>
                    {isSelf && (
                      <div className="text-[11px] font-medium text-primary">
                        {t("self_row_hint")}
                      </div>
                    )}
                  </div>
                </div>
                <StatusBadge status={r.role} className="shrink-0" />
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 shrink-0">{t("email")}</span>
                  <span dir="ltr" className="truncate font-medium tabular-nums text-slate-700">
                    {r.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 shrink-0">{t("created_at")}</span>
                  <span dir="ltr" className="font-medium tabular-nums text-slate-700">
                    {createdDate}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => openEdit(r)}
                  aria-label={editLabel}
                  title={editLabel}
                  className="text-slate-600 hover:text-slate-900"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {!isSelf && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    onClick={() => requestDelete(r)}
                    aria-label={deleteLabel}
                    title={deleteLabel}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
