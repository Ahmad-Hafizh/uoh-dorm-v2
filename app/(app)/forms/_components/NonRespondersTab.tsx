"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  MessageCircle,
  Pencil,
  Phone,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/context/I18nContext";
import { buildWhatsAppUrl, formatSaudiPhoneForWA } from "@/lib/phone";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { AdminFormDto, NonResponderDto } from "../_lib/types";

const REMINDER_TEMPLATES_STORAGE_KEY = "uoh_form_reminder_templates";

interface ReminderTemplatePair {
  personal: string;
  group: string;
}

const DEFAULT_REMINDER_TEMPLATES: Record<"en" | "ar", ReminderTemplatePair> = {
  en: {
    personal:
      "Assalamu'alaikum {name}, friendly reminder to please complete the form: *{form_title}* as soon as possible. Thank you.",
    group: `*Reminder: {form_title}*
The following {count} students have not completed the form yet:

{list}

Please complete it via the dormitory portal.`,
  },
  ar: {
    personal:
      "السلام عليكم {name}، نرجو منك التكرم بتعبئة نموذج: *{form_title}* في أقرب وقت ممكن. شكرًا لتعاونك.",
    group: `*تذكير بتعبئة نموذج: {form_title}*
الطلاب التالية أسماؤهم ({count}) لم يقوموا بتعبئة النموذج بعد:

{list}

نرجو المبادرة بالتعبئة عبر بوابة السكن.`,
  },
};

const PERSONAL_VARS = ["{name}", "{room}", "{form_title}", "{deadline}"];
const GROUP_VARS = ["{form_title}", "{deadline}", "{count}", "{list}"];

const templateListeners = new Set<() => void>();

function subscribeTemplates(cb: () => void) {
  templateListeners.add(cb);
  return () => {
    templateListeners.delete(cb);
  };
}

function readRawTemplates(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(REMINDER_TEMPLATES_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function parseReminderTemplates(raw: string, lang: "en" | "ar"): ReminderTemplatePair {
  const defaults = DEFAULT_REMINDER_TEMPLATES[lang];
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<Record<"en" | "ar", Partial<ReminderTemplatePair>>>;
    const saved = parsed?.[lang];
    return {
      personal: saved?.personal?.trim() ? saved.personal : defaults.personal,
      group: saved?.group?.trim() ? saved.group : defaults.group,
    };
  } catch {
    return defaults;
  }
}

function saveReminderTemplates(lang: "en" | "ar", templates: ReminderTemplatePair) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(REMINDER_TEMPLATES_STORAGE_KEY);
    const parsed: Partial<Record<"en" | "ar", ReminderTemplatePair>> = raw ? JSON.parse(raw) : {};
    parsed[lang] = templates;
    window.localStorage.setItem(REMINDER_TEMPLATES_STORAGE_KEY, JSON.stringify(parsed));
    templateListeners.forEach((cb) => cb());
  } catch {
    // Ignore storage quota errors
  }
}

async function copyText(text: string, successMsg: string, emptyMsg: string) {
  if (!text.trim()) {
    toast.error(emptyMsg);
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMsg);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    toast.success(successMsg);
  }
}

export function NonRespondersTab({
  form,
  nonResponders,
  loading,
}: {
  form: AdminFormDto;
  nonResponders: NonResponderDto[];
  loading: boolean;
}) {
  const { t, lang, dir } = useI18n();
  const [search, setSearch] = useState("");
  const [showEditor, setShowEditor] = useState(false);
  const rawTemplates = useSyncExternalStore(subscribeTemplates, readRawTemplates, () => "");
  const templates = useMemo(() => parseReminderTemplates(rawTemplates, lang), [rawTemplates, lang]);

  const updateTemplate = (key: keyof ReminderTemplatePair, value: string) => {
    saveReminderTemplates(lang, { ...templates, [key]: value });
  };

  const resetTemplates = () => {
    saveReminderTemplates(lang, { ...DEFAULT_REMINDER_TEMPLATES[lang] });
    toast.success(t("templates_reset_toast"));
  };

  const deadlineLabel = useMemo(() => {
    if (!form.closesAt) return t("no_deadline");
    return new Date(form.closesAt).toLocaleString(lang === "ar" ? "ar-SA" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }, [form.closesAt, lang, t]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    if (!q) return nonResponders;
    return nonResponders.filter(
      (s) =>
        s.nameEn.toLocaleLowerCase().includes(q) ||
        (s.nameAr ?? "").toLocaleLowerCase().includes(q) ||
        s.universityId.toLocaleLowerCase().includes(q) ||
        (s.roomNumber ?? "").toLocaleLowerCase().includes(q) ||
        (s.phone ?? "").toLocaleLowerCase().includes(q),
    );
  }, [nonResponders, search]);

  const displayNameOf = (s: NonResponderDto) =>
    lang === "ar" && s.nameAr ? s.nameAr : s.nameEn || s.nameAr || "—";

  const renderPersonalMessage = (s: NonResponderDto) => {
    return templates.personal
      .replaceAll("{name}", displayNameOf(s))
      .replaceAll("{room}", s.roomNumber || "—")
      .replaceAll("{form_title}", form.title)
      .replaceAll("{deadline}", deadlineLabel);
  };

  const handleCopyGroupReminder = () => {
    const listText = filtered
      .map((s, idx) => {
        const roomSuffix = s.roomNumber ? ` — ${t("room")} ${s.roomNumber}` : "";
        return `${idx + 1}. ${displayNameOf(s)}${roomSuffix}`;
      })
      .join("\n");
    const msg = templates.group
      .replaceAll("{form_title}", form.title)
      .replaceAll("{deadline}", deadlineLabel)
      .replaceAll("{count}", String(filtered.length))
      .replaceAll("{list}", listText);

    void copyText(
      msg,
      t("reminder_copied_toast").replace("{count}", String(filtered.length)),
      t("no_data"),
    );
  };

  const handleCopyPhones = () => {
    const seen = new Set<string>();
    const phones: string[] = [];
    for (const s of filtered) {
      const trimmed = (s.phone || "").trim();
      if (!trimmed || !formatSaudiPhoneForWA(trimmed)) continue;
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        phones.push(trimmed);
      }
    }
    void copyText(
      phones.join("\n"),
      t("numbers_copied_toast").replace("{count}", String(phones.length)),
      t("no_phones_to_copy"),
    );
  };

  const validPhoneCount = filtered.filter((s) => Boolean(formatSaudiPhoneForWA(s.phone))).length;

  if (loading) {
    return (
      <div
        className="space-y-3 rounded-card border border-border bg-white p-5 shadow-card"
        role="status"
        aria-busy="true"
        aria-label={t("loading")}
      >
        <Skeleton className="h-9 w-full max-w-sm rounded-full" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
    );
  }

  if (nonResponders.length === 0) {
    return (
      <div className="rounded-card border border-border bg-white p-6 shadow-card">
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          title={t("all_students_responded")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Collapsible Template Editor */}
      {showEditor && (
        <Card
          dir={dir}
          className="space-y-3 rounded-card border-border bg-white p-4 sm:p-5 text-start shadow-card"
          data-testid="reminder-template-editor"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{t("edit_reminder_message")}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={resetTemplates}
                className="gap-1.5 text-xs text-slate-600 hover:text-slate-900"
                data-testid="reset-templates-btn"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t("reset_default")}</span>
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                shape="pill"
                aria-label={t("close")}
                onClick={() => setShowEditor(false)}
                className="text-slate-500"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">
                {t("personal_wa_template")}
              </Label>
              <Textarea
                rows={4}
                value={templates.personal}
                onChange={(e) => updateTemplate("personal", e.target.value)}
                className="bg-slate-50/60"
              />
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                <span>{t("available_variables")}:</span>
                {PERSONAL_VARS.map((v) => (
                  <code key={v} dir="ltr" className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                    {v}
                  </code>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">
                {t("group_wa_template")}
              </Label>
              <Textarea
                rows={4}
                value={templates.group}
                onChange={(e) => updateTemplate("group", e.target.value)}
                className="bg-slate-50/60"
              />
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                <span>{t("available_variables")}:</span>
                {GROUP_VARS.map((v) => (
                  <code key={v} dir="ltr" className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                    {v}
                  </code>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Unified v2.1 Workspace Card: Toolbar + Non-Responders Table */}
      <div className="rounded-card border border-border bg-white shadow-card overflow-hidden">
        {/* Toolbar inside Card */}
        <div className="flex flex-col gap-2.5 border-b border-slate-100 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-5">
          <div className="relative w-full sm:max-w-xs sm:flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("search_non_responders")}
              className="w-full rounded-full border-transparent bg-slate-100/80 ps-9 shadow-none focus-visible:border-slate-200 focus-visible:bg-white"
              data-testid="search-non-responders-input"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
            <Button
              type="button"
              variant="pillSecondary"
              size="sm"
              onClick={() => setShowEditor((prev) => !prev)}
              className={
                showEditor
                  ? "border-primary/40 bg-blue-50 text-primary hover:bg-blue-100/70"
                  : undefined
              }
              data-testid="edit-reminder-message-btn"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t("edit_reminder_message")}</span>
            </Button>

            <Button
              type="button"
              variant="pillSecondary"
              size="sm"
              onClick={handleCopyGroupReminder}
              disabled={filtered.length === 0}
              className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80"
              data-testid="copy-group-reminder-btn"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {t("copy_group_reminder")} ({filtered.length})
              </span>
            </Button>

            <Button
              type="button"
              variant="pillSecondary"
              size="sm"
              onClick={handleCopyPhones}
              disabled={validPhoneCount === 0}
              data-testid="copy-phones-btn"
            >
              <Phone className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {t("copy_numbers")} ({validPhoneCount})
              </span>
            </Button>
          </div>
        </div>

        <div className="max-h-[60dvh] overflow-auto">
          <Table className="min-w-[660px] tabular-nums">
            <TableHeader>
              <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                <TableHead className="sticky top-0 z-[1] ps-5 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {t("university_id")}
                </TableHead>
                <TableHead className="sticky top-0 z-[1] bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {t("full_name")}
                </TableHead>
                <TableHead className="sticky top-0 z-[1] bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {t("room")}
                </TableHead>
                <TableHead className="sticky top-0 z-[1] bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {t("phone")}
                </TableHead>
                <TableHead className="sticky top-0 z-[1] pe-5 bg-slate-50 text-end text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {t("actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    {t("no_data")}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((s) => {
                  const waUrl = buildWhatsAppUrl(s.phone, renderPersonalMessage(s));
                  return (
                    <TableRow key={s.id} className="hover:bg-slate-50/70">
                      <TableCell
                        dir="ltr"
                        className="ps-5 whitespace-nowrap font-mono text-[13px] font-semibold text-slate-900"
                      >
                        {s.universityId || "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="text-[13px] font-semibold text-slate-900">
                          {displayNameOf(s)}
                        </div>
                        {lang === "ar" && s.nameAr && s.nameEn && s.nameEn !== s.nameAr ? (
                          <div className="text-xs text-slate-500">{s.nameEn}</div>
                        ) : lang === "en" && s.nameAr && s.nameAr !== s.nameEn ? (
                          <div className="text-[14px] font-medium text-slate-500">{s.nameAr}</div>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[13px] font-medium text-slate-700">
                        {s.roomNumber || "—"}
                      </TableCell>
                      <TableCell
                        dir="ltr"
                        className="whitespace-nowrap font-mono text-xs text-slate-600"
                      >
                        {s.phone || "—"}
                      </TableCell>
                      <TableCell className="pe-5 whitespace-nowrap text-end">
                        {waUrl ? (
                          <Button
                            size="sm"
                            variant="pillSecondary"
                            asChild
                            className="border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100/80 hover:text-emerald-800"
                            data-testid={`remind-wa-${s.id}`}
                          >
                            <a href={waUrl} target="_blank" rel="noopener noreferrer">
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>{t("send_whatsapp")}</span>
                            </a>
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">{t("invalid_phone")}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
