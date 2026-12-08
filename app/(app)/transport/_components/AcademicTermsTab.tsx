"use client";

import axios from "axios";
import { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { AcademicTermDto } from "../../schedule/_lib/types";

interface AcademicTermsTabProps {
  terms: AcademicTermDto[];
  onRefresh: () => Promise<void>;
}

interface TermFormState {
  code: string;
  nameEn: string;
  nameAr: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

const EMPTY_TERM_FORM: TermFormState = {
  code: "",
  nameEn: "",
  nameAr: "",
  startDate: "",
  endDate: "",
  isActive: false,
};

export function AcademicTermsTab({ terms, onRefresh }: AcademicTermsTabProps) {
  const { t, lang } = useI18n();

  const [formOpen, setFormOpen] = useState(false);
  const [editingTerm, setEditingTerm] = useState<AcademicTermDto | null>(null);
  const [form, setForm] = useState<TermFormState>(EMPTY_TERM_FORM);
  const [saving, setSaving] = useState(false);

  const [deletingTerm, setDeletingTerm] = useState<AcademicTermDto | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const [announceOpen, setAnnounceOpen] = useState(false);
  const [announceTitleEn, setAnnounceTitleEn] = useState("");
  const [announceTitleAr, setAnnounceTitleAr] = useState("");
  const [announceBodyEn, setAnnounceBodyEn] = useState("");
  const [announceBodyAr, setAnnounceBodyAr] = useState("");
  const [announcing, setAnnouncing] = useState(false);

  const openCreate = () => {
    setEditingTerm(null);
    setForm({ ...EMPTY_TERM_FORM, isActive: terms.length === 0 });
    setFormOpen(true);
  };

  const openEdit = (term: AcademicTermDto) => {
    setEditingTerm(term);
    setForm({
      code: term.code,
      nameEn: term.nameEn,
      nameAr: term.nameAr,
      startDate: term.startDate ? term.startDate.slice(0, 10) : "",
      endDate: term.endDate ? term.endDate.slice(0, 10) : "",
      isActive: term.isActive,
    });
    setFormOpen(true);
  };

  const handleSaveTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim(),
        nameEn: form.nameEn.trim(),
        nameAr: form.nameAr.trim(),
        startDate: form.startDate.trim() || null,
        endDate: form.endDate.trim() || null,
        isActive: form.isActive,
      };
      if (editingTerm) {
        await api.patch(`/academic-terms/${encodeURIComponent(editingTerm.id)}`, payload);
        toast.success(t("trans_term_updated"));
      } else {
        await api.post("/academic-terms", payload);
        toast.success(t("trans_term_created"));
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSetActive = async (term: AcademicTermDto) => {
    setActivatingId(term.id);
    try {
      await api.patch(`/academic-terms/${encodeURIComponent(term.id)}`, { isActive: true });
      toast.success(t("trans_term_activated"));
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setActivatingId(null);
    }
  };

  const handleDeleteTerm = async () => {
    if (!deletingTerm) return;
    setSaving(true);
    try {
      await api.delete(`/academic-terms/${encodeURIComponent(deletingTerm.id)}`);
      toast.success(t("trans_term_deleted"));
      setDeletingTerm(null);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const openAnnounceDialog = (term: AcademicTermDto) => {
    setAnnounceTitleEn(`Submit Your Class Schedule — ${term.nameEn}`);
    setAnnounceTitleAr(`يرجى رفع جدولك الدراسي — ${term.nameAr}`);
    setAnnounceBodyEn(
      `Dear students, please open the Class Schedule page (/schedule) and import your official University of Ha'il timetable PDF for ${term.nameEn} so dormitory bus transport waves can be scheduled accurately.`,
    );
    setAnnounceBodyAr(
      `أعزاءنا الطلاب، يرجى الدخول إلى صفحة الجدول الدراسي (/schedule) واستيراد ملف الجدول PDF من بوابة جامعة حائل للفصل (${term.nameAr}) وتحديد حالة الاحتياج لحافلة السكن حتى يتم تنظيم موجات النقل بدقة.`,
    );
    setAnnounceOpen(true);
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnnouncing(true);
    try {
      await api.post("/announcements", {
        title_en: announceTitleEn.trim(),
        title_ar: announceTitleAr.trim(),
        body_en: announceBodyEn.trim(),
        body_ar: announceBodyAr.trim(),
        category: "TRANSPORT",
        pinned: true,
        attachment_file_ids: [],
      });
      toast.success(t("trans_announce_published"));
      setAnnounceOpen(false);
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setAnnouncing(false);
    }
  };

  const activeTerm = terms.find((term) => term.isActive) ?? null;

  return (
    <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-start">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            {t("trans_terms_title")}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{t("trans_terms_desc")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTerm && (
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => openAnnounceDialog(activeTerm)}
              className="gap-1.5"
              data-testid="announce-schedule-collection-btn"
            >
              <Megaphone className="h-3.5 w-3.5 text-primary" />
              <span>{t("trans_announce_collection")}</span>
            </Button>
          )}
          <Button
            type="button"
            variant="pillPrimary"
            onClick={openCreate}
            className="gap-1.5"
            data-testid="add-academic-term-btn"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t("trans_add_term")}</span>
          </Button>
        </div>
      </div>

      {terms.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          compact
          title={t("trans_terms_empty_title")}
          description={t("trans_terms_empty_desc")}
          action={
            <Button type="button" variant="pillPrimary" onClick={openCreate} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>{t("trans_add_term")}</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {terms.map((term) => {
            const count = term.scheduleCount ?? 0;
            const canDelete = !term.isActive && count === 0;
            return (
              <div
                key={term.id}
                className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between text-start"
                data-testid={`academic-term-row-${term.code}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      dir="ltr"
                      className="rounded-full bg-white px-2.5 py-0.5 text-xs font-mono font-bold text-slate-800 border border-slate-200 tabular-nums"
                    >
                      {term.code}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {lang === "ar" ? term.nameAr : term.nameEn}
                    </span>
                    <StatusBadge
                      tone={term.isActive ? "success" : "neutral"}
                      label={term.isActive ? t("active") : t("inactive")}
                      dot
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>{lang === "ar" ? term.nameEn : term.nameAr}</span>
                    {(term.startDate || term.endDate) && (
                      <span dir="ltr" className="tabular-nums">
                        {term.startDate?.slice(0, 10) ?? "—"} → {term.endDate?.slice(0, 10) ?? "—"}
                      </span>
                    )}
                    <span className="font-semibold text-slate-700 tabular-nums">
                      {count} {t("trans_schedules_count_unit")}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!term.isActive && (
                    <Button
                      type="button"
                      size="sm"
                      variant="pillSecondary"
                      disabled={activatingId === term.id}
                      onClick={() => void handleSetActive(term)}
                      className="h-8 px-3 text-xs gap-1"
                    >
                      {activatingId === term.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                      <span>{t("trans_set_active")}</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="pillSecondary"
                    onClick={() => openEdit(term)}
                    className="h-8 px-3 text-xs gap-1"
                  >
                    <Pencil className="h-3.5 w-3.5 text-slate-500" />
                    <span>{t("edit")}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="pillSecondary"
                    disabled={!canDelete}
                    title={
                      !canDelete ? t("trans_term_delete_blocked_hint") : t("delete")
                    }
                    onClick={() => setDeletingTerm(term)}
                    className="h-8 px-3 text-xs gap-1 border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t("delete")}</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Term Dialog */}
      <Dialog open={formOpen} onOpenChange={(next) => !saving && setFormOpen(next)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader className="text-start">
            <DialogTitle className="text-lg font-semibold text-slate-900">
              {editingTerm ? t("trans_edit_term_title") : t("trans_add_term_title")}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {t("trans_term_dialog_desc")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTerm} className="space-y-3.5">
            <div className="space-y-1.5 text-start">
              <Label htmlFor="term-code">{t("trans_term_code")}</Label>
              <Input
                id="term-code"
                dir="ltr"
                required
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="2026-1"
              />
            </div>

            <div className="space-y-1.5 text-start">
              <Label htmlFor="term-name-en">{t("trans_term_name_en")}</Label>
              <Input
                id="term-name-en"
                dir="ltr"
                required
                value={form.nameEn}
                onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))}
                placeholder="First Semester 2026/2027"
              />
            </div>

            <div className="space-y-1.5 text-start">
              <Label htmlFor="term-name-ar">{t("trans_term_name_ar")}</Label>
              <Input
                id="term-name-ar"
                dir="rtl"
                required
                value={form.nameAr}
                onChange={(e) => setForm((f) => ({ ...f, nameAr: e.target.value }))}
                placeholder="الفصل الدراسي الأول 1448"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 text-start">
                <Label htmlFor="term-start">{t("start_date")}</Label>
                <Input
                  id="term-start"
                  type="date"
                  dir="ltr"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="term-end">{t("end_date")}</Label>
                <Input
                  id="term-end"
                  type="date"
                  dir="ltr"
                  value={form.endDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="text-start">
                <p className="text-xs font-semibold text-slate-900">{t("trans_set_active_term")}</p>
                <p className="text-[11px] text-slate-500">{t("trans_set_active_term_hint")}</p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, isActive: checked }))}
              />
            </div>

            <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setFormOpen(false)}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={saving} className="w-full sm:w-auto gap-1.5">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Announce Schedule Collection Dialog */}
      <Dialog open={announceOpen} onOpenChange={(next) => !announcing && setAnnounceOpen(next)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader className="text-start">
            <DialogTitle className="text-lg font-semibold text-slate-900">
              {t("trans_announce_collection")}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {t("trans_announce_collection_desc")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePublishAnnouncement} className="space-y-3">
            <div className="space-y-1 text-start">
              <Label htmlFor="ann-title-en">{t("title_en")}</Label>
              <Input
                id="ann-title-en"
                dir="ltr"
                required
                value={announceTitleEn}
                onChange={(e) => setAnnounceTitleEn(e.target.value)}
              />
            </div>
            <div className="space-y-1 text-start">
              <Label htmlFor="ann-body-en">{t("body_en")}</Label>
              <Textarea
                id="ann-body-en"
                dir="ltr"
                rows={3}
                required
                value={announceBodyEn}
                onChange={(e) => setAnnounceBodyEn(e.target.value)}
              />
            </div>
            <div className="space-y-1 text-start">
              <Label htmlFor="ann-title-ar">{t("title_ar")}</Label>
              <Input
                id="ann-title-ar"
                dir="rtl"
                required
                value={announceTitleAr}
                onChange={(e) => setAnnounceTitleAr(e.target.value)}
              />
            </div>
            <div className="space-y-1 text-start">
              <Label htmlFor="ann-body-ar">{t("body_ar")}</Label>
              <Textarea
                id="ann-body-ar"
                dir="rtl"
                rows={3}
                required
                value={announceBodyAr}
                onChange={(e) => setAnnounceBodyAr(e.target.value)}
              />
            </div>

            <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={announcing}
                onClick={() => setAnnounceOpen(false)}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={announcing} className="w-full sm:w-auto gap-1.5">
                {announcing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("trans_publish_announcement")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Term Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingTerm)}
        onOpenChange={(next) => !next && setDeletingTerm(null)}
        title={t("trans_delete_term_confirm_title")}
        description={t("trans_delete_term_confirm_desc").replace(
          "{code}",
          deletingTerm?.code ?? "",
        )}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={saving}
        onConfirm={() => void handleDeleteTerm()}
      />
    </section>
  );
}
