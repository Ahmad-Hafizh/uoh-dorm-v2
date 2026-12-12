"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  Download,
  Home,
  Loader2,
  Pencil,
  Phone,
  Plane,
  Plus,
  Search,
  Trash2,
  UserX,
} from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatusBadge } from "@/components/shared/StatusBadge";

type CensusStatus = "TRAVELING" | "NOT_TRAVELING" | "NO_RESPONSE";
type RosterFilter = "ALL" | CensusStatus;

interface StaffTravelCampaign {
  id: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  deadline: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  travelingCount: number;
  notTravelingCount: number;
  noResponseCount: number;
  totalActiveStudents: number;
}

interface RosterStudent {
  studentId: string;
  universityId: string;
  nameEn: string;
  nameAr: string;
  roomNumber: string;
  address: string;
  residenceStatus: "INSIDE_SAKAN" | "OUTSIDE_SAKAN" | string;
  programEn: string;
  programAr: string;
  phone: string;
  censusStatus: CensusStatus;
  note: string | null;
  linkedRequestId: string | null;
  ticketRequestStatus: string | null;
  ticketRequestCode: string | null;
  updatedAt: string | null;
}

interface SummaryPayload {
  campaign: {
    id: string;
    titleEn: string;
    titleAr: string;
    descriptionEn: string | null;
    descriptionAr: string | null;
    deadline: string | null;
    isActive: boolean;
  };
  counts: {
    travelingCount: number;
    notTravelingCount: number;
    noResponseCount: number;
    totalActiveStudents: number;
  };
  students: RosterStudent[];
}

function toInputDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function formatDateDisplay(iso: string | null | undefined, lang: string): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return dt.toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function TravelCensusTab() {
  const { t, lang, dir } = useI18n();
  const { user } = useAuth();
  const isAdmin = !!user && user.role === "admin";

  const [campaigns, setCampaigns] = useState<StaffTravelCampaign[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [campaignsLoaded, setCampaignsLoaded] = useState(false);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);

  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [rosterFilter, setRosterFilter] = useState<RosterFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [togglingActive, setTogglingActive] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Create / Edit dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<StaffTravelCampaign | null>(null);
  const [titleEn, setTitleEn] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [deadline, setDeadline] = useState("");
  const [isActiveInput, setIsActiveInput] = useState(true);
  const [savingForm, setSavingForm] = useState(false);

  // Delete confirm state (Admin only)
  const [deleteTarget, setDeleteTarget] = useState<StaffTravelCampaign | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSummary = useCallback(async (campaignId: string) => {
    if (!campaignId) {
      setSummary(null);
      return;
    }
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await api.get<SummaryPayload>(`/travel-campaigns/${campaignId}/summary`);
      setSummary(res.data);
    } catch (e) {
      setSummaryError(
        formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined),
      );
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadCampaigns = useCallback(
    async (preferredId?: string) => {
      setCampaignsError(null);
      try {
        const res = await api.get<StaffTravelCampaign[]>("/travel-campaigns", {
          params: { view: "staff" },
        });
        const list = Array.isArray(res.data) ? res.data : [];
        setCampaigns(list);
        const nextId =
          (preferredId && list.some((c) => c.id === preferredId) ? preferredId : null) ??
          (selectedId && list.some((c) => c.id === selectedId) ? selectedId : null) ??
          list[0]?.id ??
          "";
        setSelectedId(nextId);
        if (nextId) {
          await loadSummary(nextId);
        } else {
          setSummary(null);
        }
      } catch (e) {
        setCampaignsError(
          formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined),
        );
      } finally {
        setCampaignsLoaded(true);
      }
    },
    [loadSummary, selectedId],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get<StaffTravelCampaign[]>("/travel-campaigns", {
          params: { view: "staff" },
        });
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setCampaigns(list);
        const initialId = list[0]?.id ?? "";
        setSelectedId(initialId);
        setCampaignsLoaded(true);
        if (initialId) {
          setSummaryLoading(true);
          try {
            const sumRes = await api.get<SummaryPayload>(
              `/travel-campaigns/${initialId}/summary`,
            );
            if (!cancelled) {
              setSummary(sumRes.data);
            }
          } catch (e) {
            if (!cancelled) {
              setSummaryError(
                formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined),
              );
            }
          } finally {
            if (!cancelled) setSummaryLoading(false);
          }
        }
      } catch (e) {
        if (!cancelled) {
          setCampaignsError(
            formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined),
          );
          setCampaignsLoaded(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedId) ?? null,
    [campaigns, selectedId],
  );

  const handleSelectCampaign = (nextId: string) => {
    setSelectedId(nextId);
    setRosterFilter("ALL");
    void loadSummary(nextId);
  };

  const openCreateDialog = () => {
    setEditingCampaign(null);
    setTitleEn("");
    setTitleAr("");
    setDescriptionEn("");
    setDescriptionAr("");
    setDeadline("");
    setIsActiveInput(true);
    setFormOpen(true);
  };

  const openEditDialog = (c: StaffTravelCampaign) => {
    setEditingCampaign(c);
    setTitleEn(c.titleEn);
    setTitleAr(c.titleAr);
    setDescriptionEn(c.descriptionEn ?? "");
    setDescriptionAr(c.descriptionAr ?? "");
    setDeadline(toInputDate(c.deadline));
    setIsActiveInput(c.isActive);
    setFormOpen(true);
  };

  const handleSaveCampaign = async () => {
    if (!titleEn.trim() || !titleAr.trim()) {
      toast.error(t("census_validation_titles_required"));
      return;
    }
    setSavingForm(true);
    try {
      const payload = {
        titleEn: titleEn.trim(),
        titleAr: titleAr.trim(),
        descriptionEn: descriptionEn.trim() || null,
        descriptionAr: descriptionAr.trim() || null,
        deadline: deadline.trim() || null,
        isActive: isActiveInput,
      };
      if (editingCampaign) {
        await api.patch(`/travel-campaigns/${editingCampaign.id}`, payload);
        toast.success(t("census_updated_toast"));
        setFormOpen(false);
        await loadCampaigns(editingCampaign.id);
      } else {
        const res = await api.post<{ id: string }>("/travel-campaigns", payload);
        toast.success(t("census_created_toast"));
        setFormOpen(false);
        await loadCampaigns(res.data.id);
      }
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleActive = async (nextActive: boolean) => {
    if (!selectedCampaign) return;
    setTogglingActive(true);
    try {
      await api.patch(`/travel-campaigns/${selectedCampaign.id}`, {
        isActive: nextActive,
      });
      toast.success(t("census_updated_toast"));
      await loadCampaigns(selectedCampaign.id);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setTogglingActive(false);
    }
  };

  const handleDeleteCampaign = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/travel-campaigns/${deleteTarget.id}`);
      toast.success(t("census_deleted_toast"));
      setDeleteTarget(null);
      await loadCampaigns();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    if (!selectedCampaign) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const ticketUrl = `${origin}/documents?request=RETURN_TICKET`;
    const deadlineEn = selectedCampaign.deadline
      ? formatDateDisplay(selectedCampaign.deadline, "en")
      : null;
    const deadlineAr = selectedCampaign.deadline
      ? formatDateDisplay(selectedCampaign.deadline, "ar")
      : null;

    const lines = [
      `📢 *${selectedCampaign.titleAr}*`,
      selectedCampaign.descriptionAr || "",
      deadlineAr ? `⏰ الموعد النهائي: ${deadlineAr}` : "",
      "يرجى تقديم طلب تذكرة السفر أو تأكيد البقاء في السكن عبر البوابة:",
      "",
      `📢 *${selectedCampaign.titleEn}*`,
      selectedCampaign.descriptionEn || "",
      deadlineEn ? `⏰ Deadline: ${deadlineEn}` : "",
      "Please submit your flight ticket request or confirm staying in the dorm via the portal:",
      ticketUrl,
    ].filter((line, i, arr) => !(line === "" && (arr[i - 1] === "" || i === 0)));

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success(t("census_whatsapp_copied"));
    } catch {
      toast.error(t("census_whatsapp_copy_failed"));
    }
  };

  const handleExportCsv = async () => {
    if (!selectedCampaign) return;
    setExportingCsv(true);
    try {
      const res = await api.get(`/travel-campaigns/${selectedCampaign.id}/summary`, {
        params: {
          format: "csv",
          lang: lang === "ar" ? "ar" : "en",
        },
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `travel-census-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(t("census_export_success"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setExportingCsv(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const list = summary?.students ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((s) => {
      if (rosterFilter !== "ALL" && s.censusStatus !== rosterFilter) return false;
      if (!q) return true;
      return (
        s.nameEn.toLowerCase().includes(q) ||
        s.nameAr.toLowerCase().includes(q) ||
        s.universityId.toLowerCase().includes(q) ||
        s.roomNumber.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
      );
    });
  }, [summary?.students, rosterFilter, searchQuery]);

  const counts = summary?.counts ?? {
    travelingCount: selectedCampaign?.travelingCount ?? 0,
    notTravelingCount: selectedCampaign?.notTravelingCount ?? 0,
    noResponseCount: selectedCampaign?.noResponseCount ?? 0,
    totalActiveStudents: selectedCampaign?.totalActiveStudents ?? 0,
  };

  const renderCampaignDialog = () => (
    <Dialog
      open={formOpen}
      onOpenChange={(open) => {
        if (!open && !savingForm) setFormOpen(false);
      }}
    >
      <DialogContent size="lg" data-testid="census-campaign-dialog">
        <DialogHeader>
          <DialogTitle>
            {editingCampaign ? t("census_edit_campaign") : t("census_new_campaign")}
          </DialogTitle>
          <DialogDescription>{t("census_form_dialog_desc")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="census-title-en" className="type-label text-slate-700">
                {t("census_field_title_en")}
              </Label>
              <Input
                id="census-title-en"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder={t("census_title_en_placeholder")}
                maxLength={200}
                data-testid="census-input-title-en"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="census-title-ar" className="type-label text-slate-700">
                {t("census_field_title_ar")}
              </Label>
              <Input
                id="census-title-ar"
                dir="rtl"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder={t("census_title_ar_placeholder")}
                maxLength={200}
                data-testid="census-input-title-ar"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="census-desc-en" className="type-label text-slate-700">
                {t("census_field_desc_en")}
              </Label>
              <Textarea
                id="census-desc-en"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                placeholder={t("census_desc_en_placeholder")}
                maxLength={2000}
                rows={3}
                className="text-base sm:text-sm"
                data-testid="census-input-desc-en"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="census-desc-ar" className="type-label text-slate-700">
                {t("census_field_desc_ar")}
              </Label>
              <Textarea
                id="census-desc-ar"
                dir="rtl"
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                placeholder={t("census_desc_ar_placeholder")}
                maxLength={2000}
                rows={3}
                className="text-base sm:text-sm"
                data-testid="census-input-desc-ar"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="census-deadline" className="type-label text-slate-700">
                {t("census_field_deadline")}
              </Label>
              <Input
                id="census-deadline"
                type="date"
                dir="ltr"
                className="text-start"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                data-testid="census-input-deadline"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
              <Label
                htmlFor="census-active-switch"
                className="type-label text-slate-700 cursor-pointer"
              >
                {t("census_field_active")}
              </Label>
              <Switch
                id="census-active-switch"
                checked={isActiveInput}
                onCheckedChange={setIsActiveInput}
                data-testid="census-input-active"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="pillSecondary"
            disabled={savingForm}
            onClick={() => setFormOpen(false)}
            className="w-full sm:w-auto"
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="pillPrimary"
            disabled={savingForm}
            onClick={() => void handleSaveCampaign()}
            className="w-full sm:w-auto gap-1.5"
            data-testid="census-save-campaign-btn"
          >
            {savingForm && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {editingCampaign ? t("census_save_campaign") : t("census_create_campaign")}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  if (!campaignsLoaded) {
    return (
      <div className="space-y-4" data-testid="travel-census-loading">
        <Skeleton className="h-24 w-full rounded-card" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="col-span-2 sm:col-span-1 h-24 rounded-card" />
        </div>
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  if (campaignsError) {
    return (
      <ErrorState
        message={campaignsError}
        onRetry={() => void loadCampaigns()}
        data-testid="travel-census-error"
      />
    );
  }

  if (campaigns.length === 0) {
    return (
      <>
        <EmptyState
          icon={Plane}
          title={t("census_empty_campaigns_title")}
          description={t("census_empty_campaigns_desc")}
          action={
            <Button
              type="button"
              variant="pillPrimary"
              onClick={openCreateDialog}
              className="gap-1.5"
              data-testid="census-empty-create-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("census_new_campaign")}</span>
            </Button>
          }
        />
        {renderCampaignDialog()}
      </>
    );
  }

  const toggleFilter = (target: CensusStatus) => {
    setRosterFilter((prev) => (prev === target ? "ALL" : target));
  };

  return (
    <div className="space-y-4" data-testid="travel-census-tab">
      {/* Campaign Selector + Action Toolbar Card */}
      <div className="rounded-card border border-border bg-white p-4 sm:p-5 shadow-card space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center flex-1 min-w-0">
            <div className="w-full sm:w-72">
              <Select
                dir={dir}
                value={selectedId}
                onValueChange={handleSelectCampaign}
              >
                <SelectTrigger
                  className="rounded-full bg-white border-slate-200 shadow-control"
                  aria-label={t("census_select_campaign")}
                  data-testid="census-campaign-select"
                >
                  <SelectValue placeholder={t("census_select_campaign")} />
                </SelectTrigger>
                <SelectContent>
                  {campaigns.map((c) => {
                    const label =
                      lang === "ar" ? c.titleAr || c.titleEn : c.titleEn || c.titleAr;
                    return (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="inline-flex items-center gap-2">
                          <span>{label}</span>
                          <span className="text-xs text-slate-400">
                            ({c.isActive ? t("census_active_badge") : t("census_closed_badge")})
                          </span>
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {selectedCampaign && (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  tone={selectedCampaign.isActive ? "success" : "neutral"}
                  dot
                  label={
                    selectedCampaign.isActive
                      ? t("census_active_badge")
                      : t("census_closed_badge")
                  }
                />
                {selectedCampaign.deadline && (
                  <span className="type-meta text-slate-500">
                    {t("census_deadline_label")}:{" "}
                    <span dir="ltr" className="font-semibold text-slate-700 tabular-nums">
                      {formatDateDisplay(selectedCampaign.deadline, lang)}
                    </span>
                  </span>
                )}
                <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50/70 px-3 py-1">
                  <Switch
                    id="census-quick-active"
                    checked={selectedCampaign.isActive}
                    disabled={togglingActive}
                    onCheckedChange={(checked) => void handleToggleActive(checked)}
                    data-testid="census-quick-active-switch"
                  />
                  <Label
                    htmlFor="census-quick-active"
                    className="type-meta font-medium text-slate-700 cursor-pointer"
                  >
                    {t("census_toggle_active")}
                  </Label>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedCampaign && (
              <>
                <Button
                  type="button"
                  variant="pillSecondary"
                  onClick={() => void handleCopyWhatsApp()}
                  className="gap-1.5"
                  data-testid="census-copy-whatsapp-btn"
                >
                  <Copy className="h-3.5 w-3.5 text-slate-600" />
                  <span>{t("census_copy_whatsapp")}</span>
                </Button>

                <Button
                  type="button"
                  variant="pillSecondary"
                  disabled={exportingCsv}
                  onClick={() => void handleExportCsv()}
                  className="gap-1.5"
                  data-testid="census-export-csv-btn"
                >
                  {exportingCsv ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-slate-600" />
                  )}
                  <span>{t("census_export_csv")}</span>
                </Button>

                <Button
                  type="button"
                  variant="pillSecondary"
                  size="icon"
                  shape="pill"
                  onClick={() => openEditDialog(selectedCampaign)}
                  aria-label={t("census_edit_campaign")}
                  title={t("census_edit_campaign")}
                  data-testid="census-edit-campaign-btn"
                >
                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                </Button>

                {isAdmin && (
                  <Button
                    type="button"
                    variant="pillSecondary"
                    size="icon"
                    shape="pill"
                    onClick={() => setDeleteTarget(selectedCampaign)}
                    aria-label={t("census_delete_campaign")}
                    title={t("census_delete_campaign")}
                    className="text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                    data-testid="census-delete-campaign-btn"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </>
            )}

            <Button
              type="button"
              variant="pillPrimary"
              onClick={openCreateDialog}
              className="gap-1.5"
              data-testid="census-new-campaign-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("census_new_campaign")}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 3 Clickable Summary Counter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <button
          type="button"
          onClick={() => toggleFilter("TRAVELING")}
          data-testid="census-kpi-traveling"
          className={`flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 ${
            rosterFilter === "TRAVELING" ? "border-sky-300 ring-1 ring-sky-200" : "border-border"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Plane className="h-[1.125em] w-[1.125em] shrink-0 text-sky-600" />
            <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
              {t("census_kpi_traveling")}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
              {counts.travelingCount}
            </span>
            <span className="type-meta text-slate-500">
              {t("census_kpi_of_total").replace("{total}", String(counts.totalActiveStudents))}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleFilter("NOT_TRAVELING")}
          data-testid="census-kpi-not-traveling"
          className={`flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 ${
            rosterFilter === "NOT_TRAVELING"
              ? "border-slate-400 ring-1 ring-slate-200"
              : "border-border"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Home className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
            <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
              {t("census_kpi_not_traveling")}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
              {counts.notTravelingCount}
            </span>
            <span className="type-meta text-slate-500">
              {t("census_kpi_of_total").replace("{total}", String(counts.totalActiveStudents))}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleFilter("NO_RESPONSE")}
          data-testid="census-kpi-no-response"
          className={`col-span-2 sm:col-span-1 flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 ${
            rosterFilter === "NO_RESPONSE"
              ? "border-amber-300 ring-1 ring-amber-200"
              : "border-border"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <UserX className="h-[1.125em] w-[1.125em] shrink-0 text-amber-600" />
            <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
              {t("census_kpi_no_response")}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
              {counts.noResponseCount}
            </span>
            <span className="type-meta text-slate-500">
              {t("census_kpi_of_total").replace("{total}", String(counts.totalActiveStudents))}
            </span>
          </div>
        </button>
      </div>

      {/* Workspace Card: Search + Filter Pills + Desktop Table / Mobile Cards */}
      <div className="rounded-card border border-border bg-white shadow-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("census_search_placeholder")}
              className="rounded-full bg-slate-100/80 border-transparent ps-9 focus-visible:bg-white focus-visible:border-slate-200"
              data-testid="census-roster-search"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  key: "ALL",
                  label: t("census_filter_all").replace(
                    "{count}",
                    String(counts.totalActiveStudents),
                  ),
                },
                {
                  key: "TRAVELING",
                  label: `${t("census_kpi_traveling")} (${counts.travelingCount})`,
                },
                {
                  key: "NOT_TRAVELING",
                  label: `${t("census_kpi_not_traveling")} (${counts.notTravelingCount})`,
                },
                {
                  key: "NO_RESPONSE",
                  label: `${t("census_kpi_no_response")} (${counts.noResponseCount})`,
                },
              ] as const
            ).map((item) => {
              const active = rosterFilter === item.key;
              return (
                <Button
                  key={item.key}
                  type="button"
                  size="sm"
                  variant={active ? "pillPrimary" : "pillSecondary"}
                  onClick={() => setRosterFilter(item.key)}
                  data-testid={`census-filter-${item.key.toLowerCase()}`}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>
        </div>

        {summaryLoading ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ) : summaryError ? (
          <div className="p-4">
            <ErrorState
              message={summaryError}
              onRetry={() => selectedId && void loadSummary(selectedId)}
            />
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-4">
            <EmptyState
              compact
              icon={Search}
              title={t("census_empty_roster_title")}
              description={t("census_empty_roster_desc")}
            />
          </div>
        ) : (
          <>
            {/* Desktop Table (md+) */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("census_col_student")}</TableHead>
                    <TableHead>{t("census_col_room")}</TableHead>
                    <TableHead>{t("census_col_status")}</TableHead>
                    <TableHead>{t("census_col_details")}</TableHead>
                    <TableHead>{t("census_col_phone")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((s) => {
                    const primaryName =
                      lang === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr;
                    const secondaryName =
                      lang === "ar" ? s.nameEn : s.nameAr;
                    const roomDisplay =
                      s.residenceStatus === "INSIDE_SAKAN"
                        ? s.roomNumber || "—"
                        : s.roomNumber || t("outside_sakan");

                    return (
                      <TableRow key={s.studentId} data-testid={`census-row-${s.studentId}`}>
                        <TableCell>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{primaryName}</p>
                            <div className="flex flex-wrap items-center gap-2 type-meta text-slate-500">
                              {s.universityId && (
                                <span dir="ltr" className="tabular-nums font-medium">
                                  {s.universityId}
                                </span>
                              )}
                              {secondaryName && secondaryName !== primaryName && (
                                <span className="truncate">{secondaryName}</span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span dir="ltr" className="inline-block tabular-nums font-medium">
                            {roomDisplay}
                          </span>
                        </TableCell>
                        <TableCell>
                          {s.censusStatus === "TRAVELING" ? (
                            <StatusBadge tone="info" dot label={t("census_status_traveling")} />
                          ) : s.censusStatus === "NOT_TRAVELING" ? (
                            <StatusBadge
                              tone="neutral"
                              dot
                              label={t("census_status_not_traveling")}
                            />
                          ) : (
                            <StatusBadge
                              tone="warning"
                              dot
                              label={t("census_status_no_response")}
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          {s.censusStatus === "TRAVELING" ? (
                            s.ticketRequestStatus ? (
                              <div className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                <StatusBadge status={s.ticketRequestStatus} />
                              </div>
                            ) : (
                              <span className="type-meta text-slate-500">
                                {t("census_no_ticket_linked")}
                              </span>
                            )
                          ) : s.censusStatus === "NOT_TRAVELING" ? (
                            <span className="type-body text-slate-700">
                              {s.note || "—"}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {s.phone ? (
                            <span
                              dir="ltr"
                              className="inline-block tabular-nums text-slate-700"
                            >
                              {s.phone}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Stacked Cards (< md, 375px safe) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredStudents.map((s) => {
                const primaryName =
                  lang === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr;
                const roomDisplay =
                  s.residenceStatus === "INSIDE_SAKAN"
                    ? s.roomNumber || "—"
                    : s.roomNumber || t("outside_sakan");

                return (
                  <div
                    key={s.studentId}
                    className="p-4 space-y-2.5"
                    data-testid={`census-mobile-card-${s.studentId}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="type-body font-semibold text-slate-900 truncate">
                          {primaryName}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 type-meta text-slate-500">
                          {s.universityId && (
                            <span dir="ltr" className="tabular-nums font-medium">
                              {s.universityId}
                            </span>
                          )}
                          <span>·</span>
                          <span>
                            {t("census_col_room")}:{" "}
                            <span dir="ltr" className="inline-block tabular-nums font-medium">
                              {roomDisplay}
                            </span>
                          </span>
                        </div>
                      </div>

                      {s.censusStatus === "TRAVELING" ? (
                        <StatusBadge tone="info" dot label={t("census_status_traveling")} />
                      ) : s.censusStatus === "NOT_TRAVELING" ? (
                        <StatusBadge
                          tone="neutral"
                          dot
                          label={t("census_status_not_traveling")}
                        />
                      ) : (
                        <StatusBadge
                          tone="warning"
                          dot
                          label={t("census_status_no_response")}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 type-meta">
                      <div className="min-w-0">
                        {s.censusStatus === "TRAVELING" ? (
                          s.ticketRequestStatus ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="text-slate-500">
                                {t("census_ticket_status_prefix")}:
                              </span>
                              <StatusBadge status={s.ticketRequestStatus} />
                            </div>
                          ) : (
                            <span className="text-slate-500">
                              {t("census_no_ticket_linked")}
                            </span>
                          )
                        ) : s.censusStatus === "NOT_TRAVELING" && s.note ? (
                          <p className="text-slate-600">{s.note}</p>
                        ) : null}
                      </div>

                      {s.phone && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                          <span dir="ltr" className="tabular-nums">
                            {s.phone}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {renderCampaignDialog()}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title={t("census_delete_confirm_title")}
        description={t("census_delete_confirm_desc").replace(
          "{title}",
          deleteTarget
            ? lang === "ar"
              ? deleteTarget.titleAr || deleteTarget.titleEn
              : deleteTarget.titleEn || deleteTarget.titleAr
            : "",
        )}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={handleDeleteCampaign}
      />
    </div>
  );
}
