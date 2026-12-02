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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
      <div className="rounded-[18px] bg-white p-10 text-center text-sm text-[#77777f] shadow-[0_1px_3px_rgba(0,0,0,.06)]">
        Loading…
      </div>
    );
  }

  if (nonResponders.length === 0) {
    return (
      <div className="rounded-[18px] bg-white p-12 text-center shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-2">
        <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500" />
        <p className="text-sm font-medium text-slate-700">{t("all_students_responded")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="h-4 w-4 text-[#77777f] pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("search_non_responders")}
            className="ps-10 h-10 bg-white rounded-full text-xs border-slate-200"
            data-testid="search-non-responders-input"
          />
        </div>

        <Button
          type="button"
          size="sm"
          variant={showEditor ? "secondary" : "outline"}
          onClick={() => setShowEditor((prev) => !prev)}
          className={`gap-1.5 h-9 rounded-full text-xs ${
            showEditor ? "border-primary/40 text-primary bg-primary/10" : "bg-white"
          }`}
          data-testid="edit-reminder-message-btn"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>{t("edit_reminder_message")}</span>
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleCopyGroupReminder}
          disabled={filtered.length === 0}
          className="gap-1.5 h-9 rounded-full text-xs bg-emerald-50/70 border-emerald-300 text-emerald-800 hover:bg-emerald-100/80"
          data-testid="copy-group-reminder-btn"
        >
          <ClipboardCopy className="h-3.5 w-3.5" />
          <span className="tabular-nums">
            {t("copy_group_reminder")} ({filtered.length})
          </span>
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleCopyPhones}
          disabled={validPhoneCount === 0}
          className="gap-1.5 h-9 rounded-full text-xs bg-white text-slate-700"
          data-testid="copy-phones-btn"
        >
          <Phone className="h-3.5 w-3.5" />
          <span className="tabular-nums">
            {t("copy_numbers")} ({validPhoneCount})
          </span>
        </Button>
      </div>

      {/* Collapsible Template Editor */}
      {showEditor && (
        <div
          dir={dir}
          className="rounded-[18px] border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.05)] space-y-3 text-start"
          data-testid="reminder-template-editor"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{t("edit_reminder_message")}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={resetTemplates}
                className="h-7 px-2.5 gap-1.5 text-xs text-slate-600 hover:text-slate-900"
                data-testid="reset-templates-btn"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t("reset_default")}</span>
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setShowEditor(false)}
                className="h-7 w-7 text-slate-500"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">{t("personal_wa_template")}</Label>
              <Textarea
                rows={4}
                value={templates.personal}
                onChange={(e) => updateTemplate("personal", e.target.value)}
                className="text-xs"
              />
              <div className="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                <span>{t("available_variables")}:</span>
                {PERSONAL_VARS.map((v) => (
                  <code key={v} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                    {v}
                  </code>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">{t("group_wa_template")}</Label>
              <Textarea
                rows={4}
                value={templates.group}
                onChange={(e) => updateTemplate("group", e.target.value)}
                className="text-xs"
              />
              <div className="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                <span>{t("available_variables")}:</span>
                {GROUP_VARS.map((v) => (
                  <code key={v} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                    {v}
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Non-Responders Table */}
      <div className="rounded-[18px] bg-white shadow-[0_1px_3px_rgba(0,0,0,.06)] overflow-hidden">
        <div className="max-h-[60dvh] overflow-auto">
          <table className="w-full border-separate border-spacing-0 text-[13px] tabular-nums">
            <thead>
              <tr>
                <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c] w-12">
                  #
                </th>
                <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                  {t("university_id")}
                </th>
                <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                  {t("full_name")}
                </th>
                <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                  {t("room")}
                </th>
                <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                  {t("phone")}
                </th>
                <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-end text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                  {t("actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#77777f]">
                    {t("no_data")}
                  </td>
                </tr>
              ) : (
                filtered.map((s, idx) => {
                  const waUrl = buildWhatsAppUrl(s.phone, renderPersonalMessage(s));
                  return (
                    <tr key={s.id} className="hover:bg-[#f4f8ff]">
                      <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3 text-[#77777f]">
                        {idx + 1}
                      </td>
                      <td
                        className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3 font-mono font-semibold text-[#242427]"
                        dir="ltr"
                      >
                        {s.universityId || "—"}
                      </td>
                      <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3">
                        <div className="font-medium text-[#242427]">{displayNameOf(s)}</div>
                        {lang === "ar" && s.nameAr && s.nameEn && s.nameEn !== s.nameAr ? (
                          <div className="text-[11px] text-[#77777f]">{s.nameEn}</div>
                        ) : lang === "en" && s.nameAr && s.nameAr !== s.nameEn ? (
                          <div className="text-[11px] text-[#77777f]">{s.nameAr}</div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3 text-[#242427]">
                        {s.roomNumber || "—"}
                      </td>
                      <td
                        className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3 font-mono text-[#242427]"
                        dir="ltr"
                      >
                        {s.phone || "—"}
                      </td>
                      <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3 text-end">
                        {waUrl ? (
                          <Button
                            size="sm"
                            variant="outline"
                            asChild
                            className="h-8 gap-1.5 rounded-full text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                            data-testid={`remind-wa-${s.id}`}
                          >
                            <a href={waUrl} target="_blank" rel="noopener noreferrer">
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>{t("send_whatsapp")}</span>
                            </a>
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {t("invalid_phone")}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
