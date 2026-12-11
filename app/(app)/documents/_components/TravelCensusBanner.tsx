"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Home,
  Loader2,
  Plane,
} from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";

export interface StudentTravelCampaignItem {
  id: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  deadline: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  myResponse: {
    status: "TRAVELING" | "NOT_TRAVELING";
    note: string | null;
    linkedRequestId: string | null;
    updatedAt: string;
  } | null;
}

function formatDeadlineDisplay(iso: string, lang: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function TravelCensusBanner({
  onRequestTicket,
}: {
  onRequestTicket?: () => void;
}) {
  const { t, lang } = useI18n();
  const [campaigns, setCampaigns] = useState<StudentTravelCampaignItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [expandedAll, setExpandedAll] = useState(false);

  const [notTravelingTarget, setNotTravelingTarget] =
    useState<StudentTravelCampaignItem | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const fetchCampaigns = useCallback(async () => {
    try {
      const res = await api.get<StudentTravelCampaignItem[]>("/travel-campaigns");
      setCampaigns(Array.isArray(res.data) ? res.data : []);
      setNowMs(Date.now());
    } catch {
      // Banner stays non-blocking if unavailable
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get<StudentTravelCampaignItem[]>("/travel-campaigns");
        if (!cancelled) {
          setCampaigns(Array.isArray(res.data) ? res.data : []);
          setNowMs(Date.now());
        }
      } catch {
        // Non-blocking
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loaded || campaigns.length === 0) return null;

  const visibleCampaigns = expandedAll ? campaigns : campaigns.slice(0, 1);
  const extraCount = campaigns.length - 1;

  const openNotTravelingDialog = (c: StudentTravelCampaignItem) => {
    setNotTravelingTarget(c);
    setNoteInput(c.myResponse?.note ?? "");
  };

  const submitResponse = async (
    campaignId: string,
    status: "TRAVELING" | "NOT_TRAVELING",
    note?: string | null,
  ) => {
    setSubmittingId(campaignId);
    try {
      await api.post(`/travel-campaigns/${campaignId}/respond`, {
        status,
        note: status === "NOT_TRAVELING" ? note?.trim() || null : null,
      });
      toast.success(t("census_response_saved"));
      setNotTravelingTarget(null);
      await fetchCampaigns();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-2.5 print:hidden" data-testid="travel-census-banner">
      {visibleCampaigns.map((c, idx) => {
        const title = lang === "ar" ? c.titleAr || c.titleEn : c.titleEn || c.titleAr;
        const description =
          lang === "ar"
            ? c.descriptionAr || c.descriptionEn
            : c.descriptionEn || c.descriptionAr;
        const isPastDeadline = Boolean(
          c.deadline && new Date(c.deadline).getTime() < nowMs,
        );
        const canRespond = c.isActive && !isPastDeadline;
        const isBusy = submittingId === c.id;

        const statusBadge =
          c.myResponse?.status === "TRAVELING" ? (
            <StatusBadge tone="info" dot label={t("census_status_traveling")} />
          ) : c.myResponse?.status === "NOT_TRAVELING" ? (
            <StatusBadge tone="neutral" dot label={t("census_status_not_traveling")} />
          ) : (
            <StatusBadge tone="warning" dot label={t("census_status_no_response")} />
          );

        return (
          <div
            key={c.id}
            data-testid={`travel-census-card-${c.id}`}
            className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/80 via-white to-blue-50/50 p-4 shadow-control"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1 space-y-1.5 text-start">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100/80 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                    <Plane className="h-3.5 w-3.5 shrink-0" />
                    <span>{t("census_banner_badge")}</span>
                  </span>
                  {statusBadge}
                  {isPastDeadline && (
                    <StatusBadge tone="destructive" label={t("census_deadline_passed")} />
                  )}
                  {idx === 0 && extraCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setExpandedAll((prev) => !prev)}
                      className="h-7 px-2.5 text-xs text-sky-700 hover:bg-sky-100/70"
                    >
                      <span>
                        {expandedAll
                          ? t("census_show_less")
                          : t("census_more_campaigns").replace("{count}", String(extraCount))}
                      </span>
                      {expandedAll ? (
                        <ChevronUp className="ms-1 h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="ms-1 h-3.5 w-3.5" />
                      )}
                    </Button>
                  )}
                </div>

                <h2 className="type-section-title font-bold text-slate-900">{title}</h2>

                {description && (
                  <p className="type-body text-slate-600 leading-relaxed">{description}</p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 type-meta text-slate-600">
                  {c.deadline && (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span>{t("census_deadline_label")}:</span>
                      <span dir="ltr" className="font-semibold text-slate-800 tabular-nums">
                        {formatDeadlineDisplay(c.deadline, lang)}
                      </span>
                    </span>
                  )}

                  {c.myResponse?.status === "TRAVELING" && c.myResponse.linkedRequestId && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{t("census_ticket_linked")}</span>
                    </span>
                  )}

                  {c.myResponse?.status === "NOT_TRAVELING" && c.myResponse.note && (
                    <span className="text-slate-600">
                      <span className="font-medium text-slate-700">
                        {t("census_your_note")}:
                      </span>{" "}
                      {c.myResponse.note}
                    </span>
                  )}
                </div>
              </div>

              {canRespond && (
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end shrink-0">
                  {onRequestTicket ? (
                    <Button
                      type="button"
                      variant="pillPrimary"
                      onClick={onRequestTicket}
                      className="w-full sm:w-auto gap-1.5"
                      data-testid={`census-request-ticket-btn-${c.id}`}
                    >
                      <Plane className="h-3.5 w-3.5 shrink-0" />
                      <span>{t("census_btn_request_ticket")}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl-flip" />
                    </Button>
                  ) : (
                    <Button
                      asChild
                      variant="pillPrimary"
                      className="w-full sm:w-auto gap-1.5"
                      data-testid={`census-request-ticket-btn-${c.id}`}
                    >
                      <Link href="/documents?request=RETURN_TICKET">
                        <Plane className="h-3.5 w-3.5 shrink-0" />
                        <span>{t("census_btn_request_ticket")}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl-flip" />
                      </Link>
                    </Button>
                  )}

                  {c.myResponse?.status === "NOT_TRAVELING" && (
                    <Button
                      type="button"
                      variant="pillSecondary"
                      disabled={isBusy}
                      onClick={() => void submitResponse(c.id, "TRAVELING")}
                      className="w-full sm:w-auto gap-1.5"
                      data-testid={`census-switch-traveling-btn-${c.id}`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plane className="h-3.5 w-3.5 text-slate-600" />
                      )}
                      <span>{t("census_btn_switch_traveling")}</span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="pillSecondary"
                    disabled={isBusy}
                    onClick={() => openNotTravelingDialog(c)}
                    className="w-full sm:w-auto gap-1.5"
                    data-testid={`census-not-traveling-btn-${c.id}`}
                  >
                    <Home className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                    <span>
                      {c.myResponse?.status === "NOT_TRAVELING"
                        ? t("census_btn_update_note")
                        : t("census_btn_not_traveling")}
                    </span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Dialog for "Staying in Dorm / Not Traveling" */}
      <Dialog
        open={Boolean(notTravelingTarget)}
        onOpenChange={(open) => {
          if (!open && !submittingId) setNotTravelingTarget(null);
        }}
      >
        <DialogContent size="md" data-testid="census-not-traveling-dialog">
          <DialogHeader>
            <DialogTitle>{t("census_dialog_not_traveling_title")}</DialogTitle>
            <DialogDescription>{t("census_dialog_not_traveling_desc")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-1">
            <Label htmlFor="census-note-textarea" className="type-label text-slate-700">
              {t("census_note_label")}
            </Label>
            <Textarea
              id="census-note-textarea"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={t("census_note_placeholder")}
              maxLength={1000}
              rows={3}
              className="text-base sm:text-sm"
              data-testid="census-note-input"
            />
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="pillSecondary"
              disabled={Boolean(submittingId)}
              onClick={() => setNotTravelingTarget(null)}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="pillPrimary"
              disabled={!notTravelingTarget || Boolean(submittingId)}
              onClick={() =>
                notTravelingTarget &&
                void submitResponse(notTravelingTarget.id, "NOT_TRAVELING", noteInput)
              }
              className="w-full sm:w-auto gap-1.5"
              data-testid="census-confirm-not-traveling-btn"
            >
              {submittingId ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Home className="h-3.5 w-3.5" />
              )}
              <span>{t("census_submit_response")}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
