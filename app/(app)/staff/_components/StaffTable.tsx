"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, Pencil, ShieldCheck } from "lucide-react";
import { StaffPageState } from "../_lib/useStaffPage";

export function StaffTable({ state }: { state: StaffPageState }) {
  const { t, rows, me, roleBadge, openEdit, del } = state;
  return (
    <Card className="border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-start px-4 py-3 font-medium">{t("name")}</th>
              <th className="text-start px-4 py-3 font-medium">{t("email")}</th>
              <th className="text-start px-4 py-3 font-medium">{t("role")}</th>
              <th className="text-start px-4 py-3 font-medium">{t("created_at")}</th>
              <th className="text-start px-4 py-3 font-medium">{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                  {t("no_data")}
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const isSelf = r.id === (me || null)?.id;
              return (
                <tr
                  key={r.id}
                  className="border-t border-slate-100 hover:bg-slate-50/60"
                  data-testid={`staff-row-${r.id}`}
                >
                  <td className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-2">
                      <div className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-primary">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <div>{r.name}</div>
                        {isSelf && (
                          <div className="text-[10px] text-primary uppercase tracking-wider">
                            — {t("self_row_hint")}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.email}</td>
                  <td className="px-4 py-3">{roleBadge(r.role)}</td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEdit(r)}
                        data-testid={`edit-staff-${r.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {!isSelf && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => del(r.id)}
                          data-testid={`delete-staff-${r.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
