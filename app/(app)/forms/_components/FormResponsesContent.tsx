"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, BarChart3, ListFilter, ExternalLink } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { FileViewButton } from "@/components/shared/FilePreview";
import { CHART_COLORS } from "../_lib/constants";
import { FormResponsesState } from "../_lib/useFormResponses";

export function FormResponsesContent({ state }: { state: FormResponsesState }) {
  const { form, responses, t, exportUrl, activeTab, setActiveTab, summaries, lang, qMap } = state;
  return (
    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <div className="flex flex-wrap items-start justify-between gap-3 pe-6">
          <div>
            <DialogTitle className="text-xl">{form.title}</DialogTitle>
            <p className="text-sm text-muted-foreground pt-1">
              {responses.length} {t("responses_count")}
            </p>
          </div>
          {responses.length > 0 && (
            <a href={exportUrl} download data-testid="export-excel-btn">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 border-emerald-300 text-emerald-800 hover:bg-emerald-50"
              >
                <Download className="h-3.5 w-3.5" />
                {t("export_excel")}
              </Button>
            </a>
          )}
        </div>
      </DialogHeader>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="pt-2">
        <TabsList className="grid w-full grid-cols-2 mb-4 bg-slate-100 p-1">
          <TabsTrigger value="summary" className="gap-1.5 text-xs">
            <BarChart3 className="h-4 w-4" /> {t("responses_summary")}
          </TabsTrigger>
          <TabsTrigger value="individual" className="gap-1.5 text-xs">
            <ListFilter className="h-4 w-4" /> {t("responses_table")} ({responses.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Visual Summary */}
        <TabsContent value="summary" className="space-y-4">
          {responses.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">{t("no_data")}</div>
          ) : (
            summaries.map((s, idx) => (
              <Card key={s.question.id} className="p-4 border-slate-200">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 mb-3">
                  <h4 className="font-semibold text-sm text-slate-900">
                    <span className="text-muted-foreground me-1.5">{idx + 1}.</span>
                    {s.question.label}
                  </h4>
                  <Badge variant="outline" className="text-[10px]">
                    {t(`q_${s.question.type}`)}
                  </Badge>
                </div>

                {s.isChoice && s.chartData ? (
                  <div className="space-y-4">
                    {/* Responsive Visual Bar Chart */}
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={s.chartData}
                          layout="vertical"
                          margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                        >
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                          <YAxis
                            dataKey="name"
                            type="category"
                            width={110}
                            tick={{ fontSize: 11 }}
                          />
                          <Tooltip
                            formatter={(value) => [`${value} ${t("responses_count")}`, "Total"]}
                            contentStyle={{ fontSize: 12, borderRadius: 6 }}
                          />
                          <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                            {s.chartData.map((_, i) => (
                              <Cell
                                key={`cell-${i}`}
                                fill={CHART_COLORS[i % CHART_COLORS.length]}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Percentage breakdown bars */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      {s.chartData.map((item, i) => (
                        <div key={item.name} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800">{item.name}</span>
                            <span className="text-muted-foreground tabular-nums">
                              {item.count} ({item.percent}%)
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${item.percent}%`,
                                backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">
                      {s.totalAnswered} / {responses.length} {t("responses_count")}
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 divide-y divide-slate-100">
                      {s.entries?.map((entry, i) => {
                        const valStr = Array.isArray(entry.val)
                          ? entry.val.join(", ")
                          : String(entry.val);
                        const isFileId =
                          s.question.type === "file" &&
                          typeof entry.val === "string" &&
                          entry.val.startsWith("file-");

                        return (
                          <div
                            key={i}
                            className="pt-1.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-muted-foreground font-medium">{entry.user}:</span>
                            {isFileId ? (
                              <FileViewButton
                                fileId={valStr}
                                className="text-primary hover:underline text-xs flex items-center gap-1"
                              >
                                <ExternalLink className="h-3 w-3" />{" "}
                                {lang === "ar" ? "معاينة الملف" : "View File"}
                              </FileViewButton>
                            ) : (
                              <span className="text-slate-800 text-end font-mono">{valStr}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </Card>
            ))
          )}
        </TabsContent>

        {/* Tab 2: Individual Responses Table / Cards */}
        <TabsContent value="individual" className="space-y-3">
          {responses.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground">{t("no_data")}</div>
          )}
          {responses.map((r) => (
            <Card key={r.id} className="p-4 border-slate-200" data-testid={`response-${r.id}`}>
              <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                <div className="text-sm font-semibold text-slate-900">{r.user_name}</div>
                <div className="text-[11px] text-muted-foreground tabular-nums">
                  {new Date(r.updated_at || r.submitted_at).toLocaleString()}
                  {r.updated_at && (
                    <span className="ms-2 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">
                      edited
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                {Object.entries(r.answers || {}).map(([qid, val]) => {
                  const q = qMap[qid];
                  const isFile =
                    q?.type === "file" && typeof val === "string" && val.startsWith("file-");
                  const displayVal = Array.isArray(val) ? val.join(", ") : val || "—";

                  return (
                    <div key={qid} className="text-sm">
                      <div className="text-xs text-muted-foreground">{q?.label || qid}</div>
                      {isFile ? (
                        <FileViewButton
                          fileId={String(val)}
                          className="text-primary hover:underline text-xs inline-flex items-center gap-1 mt-0.5"
                        >
                          <ExternalLink className="h-3 w-3" />{" "}
                          {lang === "ar" ? "معاينة المرفق" : "View attachment"}
                        </FileViewButton>
                      ) : (
                        <div className="text-slate-800">{displayVal}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </DialogContent>
  );
}
