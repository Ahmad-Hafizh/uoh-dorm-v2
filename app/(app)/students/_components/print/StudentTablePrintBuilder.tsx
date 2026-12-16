"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Check,
  Columns3,
  Download,
  Eye,
  FileSignature,
  FileSpreadsheet,
  Filter,
  LayoutTemplate,
  PenLine,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { Student, StudyProgram } from "../../_lib/types";
import { resolveStudentResidencyType } from "../../_lib/expiry";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { getCountryLabel } from "@/constants/countries";
import type { SystemSettingData } from "@/lib/print-settings";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogSheetGrabber,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudentPrintDocument } from "./StudentPrintDocument";
import {
  buildStudentPrintColumns,
  downloadStudentTableCsv,
  downloadStudentTableXlsx,
  HANDOVER_COLUMNS,
  IMMIGRATION_COLUMNS,
  ROSTER_COLUMNS,
  type PrintColumnKey,
  type PrintDataScope,
  type PrintPresetId,
  type PrintSortBy,
} from "./buildPrintColumns";

const emptySubscribe = () => () => {};
const getIsClient = () => true;
const getServerIsClient = () => false;
const DATE_LOCALES = { ar: "ar-SA", en: "en-US" } as const;

interface StudentTablePrintBuilderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allStudents: Student[];
  filteredStudents: Student[];
  selectedIds: Set<string>;
  programs: StudyProgram[];
  systemSettings: SystemSettingData;
  initialScope?: PrintDataScope;
}

export function StudentTablePrintBuilder({
  open,
  onOpenChange,
  allStudents,
  filteredStudents,
  selectedIds,
  programs,
  systemSettings,
  initialScope,
}: StudentTablePrintBuilderProps) {
  const { t, lang } = useI18n();
  const { user } = useAuth();

  const isClient = useSyncExternalStore(emptySubscribe, getIsClient, getServerIsClient);
  const [activeTab, setActiveTab] = useState<"settings" | "preview">("settings");
  const [userScope, setUserScope] = useState<PrintDataScope | null>(null);
  const [activePreset, setActivePreset] = useState<PrintPresetId>("handover");

  const defaultSubtitle = useMemo(() => {
    if (!isClient) return "";
    return new Date().toLocaleDateString(DATE_LOCALES[lang], {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }, [isClient, lang]);

  const printedOn = useMemo(() => {
    if (!isClient) return "";
    return new Date().toLocaleDateString(DATE_LOCALES[lang], {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }, [isClient, lang]);

  const [docTitleOverride, setDocTitleOverride] = useState<string | null>(null);
  const [docSubtitleOverride, setDocSubtitleOverride] = useState<string | null>(null);
  const docTitle = docTitleOverride ?? t("default_handover_title");
  const docSubtitle = docSubtitleOverride ?? defaultSubtitle;

  const rawScope: PrintDataScope =
    userScope ?? initialScope ?? (selectedIds.size > 0 ? "selected" : "filtered");
  const dataScope: PrintDataScope =
    rawScope === "selected" && selectedIds.size === 0 ? "filtered" : rawScope;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setUserScope(null);
    onOpenChange(nextOpen);
  };

  const [residenceFilter, setResidenceFilter] = useState<
    "ALL" | "INSIDE_SAKAN" | "OUTSIDE_SAKAN"
  >("ALL");
  const [nationalityFilter, setNationalityFilter] = useState<string>("ALL");
  const [residencyTypeFilter, setResidencyTypeFilter] = useState<
    "ALL" | "IQOMAH" | "STUDENT_VISA"
  >("ALL");
  const [sortBy, setSortBy] = useState<PrintSortBy>("room");

  const [selectedColumns, setSelectedColumns] =
    useState<Record<PrintColumnKey, boolean>>(HANDOVER_COLUMNS);
  const [includeSignature, setIncludeSignature] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(false);
  const [customBlankTitle, setCustomBlankTitle] = useState("");

  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [rowDensity, setRowDensity] = useState<"compact" | "spacious">("spacious");
  const [showLetterhead, setShowLetterhead] = useState(true);
  const [showFooterSignature, setShowFooterSignature] = useState(true);

  const applyPreset = (preset: Exclude<PrintPresetId, "custom">) => {
    const presetDefaultTitles = new Set([
      "",
      t("default_handover_title"),
      t("default_roster_title"),
      t("default_immigration_title"),
    ]);
    const shouldReplaceTitle = presetDefaultTitles.has(docTitle.trim());
    setActivePreset(preset);

    if (preset === "handover") {
      setSelectedColumns({ ...HANDOVER_COLUMNS });
      setIncludeSignature(true);
      setIncludeNotes(false);
      setRowDensity("spacious");
      setOrientation("portrait");
      if (shouldReplaceTitle) setDocTitleOverride(t("default_handover_title"));
    } else if (preset === "roster") {
      setSelectedColumns({ ...ROSTER_COLUMNS });
      setIncludeSignature(false);
      setIncludeNotes(false);
      setRowDensity("compact");
      setOrientation("landscape");
      if (shouldReplaceTitle) setDocTitleOverride(t("default_roster_title"));
    } else {
      setSelectedColumns({ ...IMMIGRATION_COLUMNS });
      setIncludeSignature(false);
      setIncludeNotes(false);
      setRowDensity("compact");
      setOrientation("landscape");
      if (shouldReplaceTitle) setDocTitleOverride(t("default_immigration_title"));
    }
  };

  const toggleColumn = (key: PrintColumnKey) => {
    setActivePreset("custom");
    setSelectedColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const baseStudents = useMemo(() => {
    if (dataScope === "selected" && selectedIds.size > 0) {
      return allStudents.filter((s) => selectedIds.has(s.id));
    }
    if (dataScope === "filtered") return filteredStudents;
    return allStudents;
  }, [dataScope, allStudents, filteredStudents, selectedIds]);

  const availableNationalities = useMemo(() => {
    const set = new Set<string>();
    for (const s of allStudents) {
      if (s.nationality) set.add(s.nationality);
    }
    return Array.from(set).sort((a, b) =>
      getCountryLabel(a, lang).localeCompare(getCountryLabel(b, lang), lang),
    );
  }, [allStudents, lang]);

  const getProgramDisplay = useMemo(() => {
    return (val?: string) => {
      if (!val) return "—";
      const found = programs.find(
        (p) => p.id === val || p.nameAr === val || p.nameEn === val,
      );
      if (!found) return val;
      return lang === "ar" ? found.nameAr || found.nameEn : found.nameEn || found.nameAr || val;
    };
  }, [programs, lang]);

  const builderStudents = useMemo(() => {
    const list = baseStudents.filter((s) => {
      if (residenceFilter !== "ALL") {
        if ((s.residenceStatus || "INSIDE_SAKAN") !== residenceFilter) return false;
      }
      if (nationalityFilter !== "ALL" && (s.nationality || "") !== nationalityFilter) {
        return false;
      }
      if (
        residencyTypeFilter !== "ALL" &&
        resolveStudentResidencyType(s) !== residencyTypeFilter
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "room") {
        const roomA = (a.room_number || "").trim();
        const roomB = (b.room_number || "").trim();
        if (!roomA && roomB) return 1;
        if (roomA && !roomB) return -1;
        const cmp = roomA.localeCompare(roomB, "en", { numeric: true, sensitivity: "base" });
        if (cmp !== 0) return cmp;
      }
      if (sortBy === "universityId") {
        return String(a.universityId || "").localeCompare(String(b.universityId || ""), "en", {
          numeric: true,
          sensitivity: "base",
        });
      }
      const nameA =
        (lang === "ar" ? a.arabicName || a.full_name : a.englishName || a.full_name) || "";
      const nameB =
        (lang === "ar" ? b.arabicName || b.full_name : b.englishName || b.full_name) || "";
      return nameA.localeCompare(nameB, lang, {
        numeric: true,
        sensitivity: "base",
      });
    });
  }, [baseStudents, residenceFilter, nationalityFilter, residencyTypeFilter, sortBy, lang]);

  const activeColumns = useMemo(
    () =>
      buildStudentPrintColumns({
        selectedColumns,
        includeNotes,
        includeSignature,
        customBlankTitle,
        lang,
        t,
        getProgramDisplay,
      }),
    [selectedColumns, includeNotes, includeSignature, customBlankTitle, lang, t, getProgramDisplay],
  );

  const handlePrint = () => {
    if (activeColumns.length === 0) {
      toast.error(t("at_least_one_column"));
      return;
    }
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const [exportingXlsx, setExportingXlsx] = useState(false);

  const handleExportCsv = () => {
    if (activeColumns.length === 0) {
      toast.error(t("at_least_one_column"));
      return;
    }
    downloadStudentTableCsv(
      builderStudents,
      activeColumns,
      docTitle.trim() || t("default_handover_title"),
    );
    toast.success(t("csv_exported_success"));
  };

  const handleExportXlsx = async () => {
    if (activeColumns.length === 0) {
      toast.error(t("at_least_one_column"));
      return;
    }
    setExportingXlsx(true);
    try {
      await downloadStudentTableXlsx(
        builderStudents,
        activeColumns,
        docTitle.trim() || t("default_handover_title"),
        lang,
        t("students"),
      );
      toast.success(t("xlsx_exported_success"));
    } finally {
      setExportingXlsx(false);
    }
  };

  const columnCheckboxes: { key: PrintColumnKey; label: string }[] = [
    { key: "row_number", label: t("col_row_number") },
    { key: "arabic_name", label: t("col_arabic_name") },
    { key: "english_name", label: t("col_english_name") },
    { key: "university_id", label: t("university_id") },
    { key: "nationality", label: t("nationality") },
    { key: "room_number", label: t("room_number") },
    { key: "phone", label: t("phone") },
    { key: "program", label: t("program_study") },
    { key: "academic_year", label: t("academic_year") },
    { key: "passport", label: t("col_passport_details") },
    { key: "residency", label: t("col_residency_details") },
  ];

  useEffect(() => {
    if (!open) return;
    const pageMargin = orientation === "landscape" ? "10mm 8mm" : "12mm 10mm";
    const styleEl = document.createElement("style");
    styleEl.id = "student-table-print-page-style";
    styleEl.textContent = `@page { size: A4 ${orientation}; margin: ${pageMargin}; }`;
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, [open, orientation]);

  return (
    <>
      {open && (
        <div id="student-table-print-root" className="hidden print:block">
          <StudentPrintDocument
            students={builderStudents}
            columns={activeColumns}
            title={docTitle}
            subtitle={docSubtitle}
            orientation={orientation}
            rowDensity={rowDensity}
            showLetterhead={showLetterhead}
            showFooterSignature={showFooterSignature}
            systemSettings={systemSettings}
            staffName={user ? user.name : undefined}
            printedOn={printedOn}
            lang={lang}
            t={t}
            isPreview={false}
          />
        </div>
      )}

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          size="2xl"
          hideGrabber
          className="w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-2rem)] sm:max-w-3xl lg:max-w-5xl max-h-[90vh] h-[90dvh] flex flex-col p-0 sm:p-0 gap-0 overflow-hidden print:hidden"
          data-testid="student-print-builder-dialog"
        >
          <DialogSheetGrabber className="mt-0 bg-slate-50/70" />
          {/* Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-border-subtle bg-slate-50/70 shrink-0 pe-12">
            <DialogHeader className="text-start space-y-1">
              <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Printer className="h-5 w-5 text-primary shrink-0" />
                <span className="truncate">{t("print_table_builder")}</span>
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed">
                {t("print_table_builder_desc")}
              </DialogDescription>
            </DialogHeader>
          </div>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "settings" | "preview")}
            className="flex-1 flex flex-col min-h-0"
          >
            {/* Sticky Toolbar */}
            <div className="px-4 sm:px-6 py-2.5 border-b border-border-subtle bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <TabsList variant="pill" className="shrink-0">
                <TabsTrigger
                  value="settings"
                  className="gap-1.5 text-xs"
                  data-testid="builder-tab-settings"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("tab_builder_settings")}</span>
                </TabsTrigger>
                <TabsTrigger
                  value="preview"
                  className="gap-1.5 text-xs"
                  data-testid="builder-tab-preview"
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("tab_builder_preview")}</span>
                  <span className="ms-1 rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700">
                    {builderStudents.length}
                  </span>
                </TabsTrigger>
              </TabsList>

              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="rounded-full text-[11px] border-slate-200 bg-slate-50 text-slate-700 tabular-nums hidden md:inline-flex"
                >
                  {t("total_students_summary").replace("{count}", String(builderStudents.length))}
                  {" · "}
                  {t("columns_count_badge").replace("{count}", String(activeColumns.length))}
                </Badge>

                <Button
                  size="sm"
                  variant="pillSecondary"
                  onClick={handleExportCsv}
                  disabled={activeColumns.length === 0}
                  className="gap-1.5"
                  data-testid="builder-export-csv-btn"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("export_csv")}</span>
                </Button>

                <Button
                  size="sm"
                  variant="pillSecondary"
                  onClick={() => void handleExportXlsx()}
                  disabled={activeColumns.length === 0 || exportingXlsx}
                  className="gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                  data-testid="builder-export-xlsx-btn"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("export_xlsx")}</span>
                </Button>

                <Button
                  size="sm"
                  variant="pillPrimary"
                  onClick={handlePrint}
                  disabled={activeColumns.length === 0}
                  className="gap-1.5"
                  data-testid="builder-print-btn"
                >
                  <Printer className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("print_save_pdf")}</span>
                </Button>
              </div>
            </div>

            {/* TAB 1: CONFIGURATION */}
            <TabsContent
              value="settings"
              className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 mt-0 space-y-5 bg-slate-50/40"
            >
              {/* 1. Quick Presets */}
              <div className="bg-white rounded-2xl border border-border-subtle p-4 shadow-control space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <LayoutTemplate className="h-4 w-4 text-primary shrink-0" />
                  <span>{t("quick_presets")}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: "handover" as const,
                        icon: FileSignature,
                        title: t("preset_handover"),
                        desc: t("preset_handover_desc"),
                      },
                      {
                        id: "roster" as const,
                        icon: Users,
                        title: t("preset_full_roster"),
                        desc: t("preset_full_roster_desc"),
                      },
                      {
                        id: "immigration" as const,
                        icon: ShieldCheck,
                        title: t("preset_immigration"),
                        desc: t("preset_immigration_desc"),
                      },
                    ] as const
                  ).map((p) => {
                    const Icon = p.icon;
                    const active = activePreset === p.id;
                    return (
                      <Button
                        key={p.id}
                        type="button"
                        variant="outline"
                        shape="rounded"
                        onClick={() => applyPreset(p.id)}
                        data-testid={`preset-${p.id}`}
                        aria-pressed={active}
                        className={`min-w-0 h-full sm:h-full min-h-0 w-full flex flex-col items-start justify-start gap-2 whitespace-normal rounded-2xl border p-4 text-start transition-all ${
                          active
                            ? "border-primary bg-blue-50/40 ring-1 ring-primary/20 text-slate-900 hover:bg-blue-50/60"
                            : "border-border-subtle bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/60"
                        }`}
                      >
                        <div className="flex w-full min-w-0 items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2 text-sm font-semibold text-slate-900 leading-snug">
                            <Icon className="mt-0.5 h-4 w-4 text-primary shrink-0" />
                            <span className="break-words">{p.title}</span>
                          </div>
                          {active && <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
                        </div>
                        <p className="w-full break-words text-xs font-normal leading-relaxed text-slate-500">
                          {p.desc}
                        </p>
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Document Details */}
              <div className="bg-white rounded-2xl border border-border-subtle p-4 shadow-control space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <PenLine className="h-4 w-4 text-primary shrink-0" />
                  <span>{t("document_details")}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="builder-doc-title" className="text-xs font-medium text-slate-700">
                      {t("document_title")}
                    </Label>
                    <Input
                      id="builder-doc-title"
                      value={docTitle}
                      onChange={(e) => setDocTitleOverride(e.target.value)}
                      placeholder={t("document_title_placeholder")}
                      className="w-full min-w-0"
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="builder-doc-subtitle" className="text-xs font-medium text-slate-700">
                      {t("document_subtitle")}
                    </Label>
                    <Input
                      id="builder-doc-subtitle"
                      value={docSubtitle}
                      onChange={(e) => setDocSubtitleOverride(e.target.value)}
                      className="w-full min-w-0"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Data Scope, Quick Filters & Sort */}
              <div className="bg-white rounded-2xl border border-border-subtle p-4 shadow-control space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Filter className="h-4 w-4 text-primary shrink-0" />
                  <span>{t("data_scope")}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
                  <div className="min-w-0 space-y-1.5">
                    <Label className="block text-xs font-medium text-slate-700 leading-snug">
                      {t("data_scope")}
                    </Label>
                    <Select
                      value={dataScope}
                      onValueChange={(v) => setUserScope(v as PrintDataScope)}
                    >
                      <SelectTrigger className="w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedIds.size > 0 && (
                          <SelectItem value="selected">
                            {t("scope_selected").replace("{count}", String(selectedIds.size))}
                          </SelectItem>
                        )}
                        <SelectItem value="filtered">
                          {t("scope_filtered").replace("{count}", String(filteredStudents.length))}
                        </SelectItem>
                        <SelectItem value="all">
                          {t("scope_all").replace("{count}", String(allStudents.length))}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <Label className="block text-xs font-medium text-slate-700 leading-snug">
                      {t("residence_status")}
                    </Label>
                    <Select
                      value={residenceFilter}
                      onValueChange={(v) =>
                        setResidenceFilter(v as "ALL" | "INSIDE_SAKAN" | "OUTSIDE_SAKAN")
                      }
                    >
                      <SelectTrigger className="w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">{t("all")}</SelectItem>
                        <SelectItem value="INSIDE_SAKAN">{t("inside_sakan")}</SelectItem>
                        <SelectItem value="OUTSIDE_SAKAN">{t("outside_sakan")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <Label className="block text-xs font-medium text-slate-700 leading-snug">
                      {t("nationality")}
                    </Label>
                    <Select value={nationalityFilter} onValueChange={setNationalityFilter}>
                      <SelectTrigger className="w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">{t("all")}</SelectItem>
                        {availableNationalities.map((nat) => (
                          <SelectItem key={nat} value={nat}>
                            {getCountryLabel(nat, lang) || nat}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <Label className="block text-xs font-medium text-slate-700 leading-snug">
                      {t("residency_document")}
                    </Label>
                    <Select
                      value={residencyTypeFilter}
                      onValueChange={(v) =>
                        setResidencyTypeFilter(v as "ALL" | "IQOMAH" | "STUDENT_VISA")
                      }
                    >
                      <SelectTrigger className="w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">{t("all")}</SelectItem>
                        <SelectItem value="IQOMAH">{t("residency_iqomah")}</SelectItem>
                        <SelectItem value="STUDENT_VISA">{t("residency_student_visa")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <Label className="block text-xs font-medium text-slate-700 leading-snug">
                      {t("sort_by")}
                    </Label>
                    <Select value={sortBy} onValueChange={(v) => setSortBy(v as PrintSortBy)}>
                      <SelectTrigger className="w-full min-w-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="room">{t("room_number")}</SelectItem>
                        <SelectItem value="name">{t("full_name")}</SelectItem>
                        <SelectItem value="universityId">{t("university_id")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* 4. Columns & Custom Blank Columns */}
              <div className="bg-white rounded-2xl border border-border-subtle p-4 shadow-control space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Columns3 className="h-4 w-4 text-primary shrink-0" />
                    <span>{t("select_columns")}</span>
                  </div>
                  <Badge variant="secondary" className="text-[11px] tabular-nums">
                    {t("columns_count_badge").replace("{count}", String(activeColumns.length))}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {columnCheckboxes.map((col) => (
                    <label
                      key={col.key}
                      className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                    >
                      <Checkbox
                        checked={selectedColumns[col.key]}
                        onCheckedChange={() => toggleColumn(col.key)}
                      />
                      <span className="truncate">{col.label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700">
                    {t("custom_blank_columns")}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                    <label className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50">
                      <Checkbox
                        checked={includeSignature}
                        onCheckedChange={(v) => {
                          setActivePreset("custom");
                          setIncludeSignature(Boolean(v));
                        }}
                      />
                      <span className="truncate">{t("signature_column")}</span>
                    </label>

                    <label className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50">
                      <Checkbox
                        checked={includeNotes}
                        onCheckedChange={(v) => {
                          setActivePreset("custom");
                          setIncludeNotes(Boolean(v));
                        }}
                      />
                      <span className="truncate">{t("notes_column")}</span>
                    </label>

                    <Input
                      value={customBlankTitle}
                      onChange={(e) => {
                        setActivePreset("custom");
                        setCustomBlankTitle(e.target.value);
                      }}
                      placeholder={t("custom_blank_column_placeholder")}
                      aria-label={t("custom_blank_column")}
                      className="w-full min-w-0"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Layout & Print Options */}
              <div className="bg-white rounded-2xl border border-border-subtle p-4 shadow-control space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <SlidersHorizontal className="h-4 w-4 text-primary shrink-0" />
                  <span>{t("layout_print_options")}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <Label className="text-xs font-medium text-slate-700">
                      {t("paper_orientation")}
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["portrait", "landscape"] as const).map((dirOpt) => (
                        <Button
                          key={dirOpt}
                          type="button"
                          variant="pillSecondary"
                          size="sm"
                          onClick={() => setOrientation(dirOpt)}
                          aria-pressed={orientation === dirOpt}
                          className={`h-auto sm:h-auto min-h-9 sm:min-h-8 w-full py-1.5 whitespace-normal text-center leading-snug ${
                            orientation === dirOpt
                              ? "border-primary bg-blue-50 text-primary ring-1 ring-primary/20 hover:bg-blue-50"
                              : ""
                          }`}
                        >
                          {t(
                            dirOpt === "portrait"
                              ? "orientation_portrait"
                              : "orientation_landscape",
                          )}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <Label className="text-xs font-medium text-slate-700">
                      {t("row_density")}
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["compact", "spacious"] as const).map((d) => (
                        <Button
                          key={d}
                          type="button"
                          variant="pillSecondary"
                          size="sm"
                          onClick={() => setRowDensity(d)}
                          aria-pressed={rowDensity === d}
                          className={`h-auto sm:h-auto min-h-9 sm:min-h-8 w-full py-1.5 whitespace-normal text-center leading-snug ${
                            rowDensity === d
                              ? "border-primary bg-blue-50 text-primary ring-1 ring-primary/20 hover:bg-blue-50"
                              : ""
                          }`}
                        >
                          {t(d === "compact" ? "row_density_compact" : "row_density_spacious")}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                    <Label htmlFor="toggle-letterhead" className="text-xs font-medium cursor-pointer">
                      {t("show_letterhead")}
                    </Label>
                    <Switch
                      id="toggle-letterhead"
                      checked={showLetterhead}
                      onCheckedChange={setShowLetterhead}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                    <Label
                      htmlFor="toggle-footer-signature"
                      className="text-xs font-medium cursor-pointer"
                    >
                      {t("show_footer_signature")}
                    </Label>
                    <Switch
                      id="toggle-footer-signature"
                      checked={showFooterSignature}
                      onCheckedChange={setShowFooterSignature}
                    />
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: LIVE PREVIEW A4 */}
            <TabsContent
              value="preview"
              className="flex-1 min-h-0 overflow-auto p-3 sm:p-6 mt-0 bg-slate-200/70"
              data-testid="builder-live-preview"
            >
              <div className="min-w-fit pb-6">
                <StudentPrintDocument
                  students={builderStudents}
                  columns={activeColumns}
                  title={docTitle}
                  subtitle={docSubtitle}
                  orientation={orientation}
                  rowDensity={rowDensity}
                  showLetterhead={showLetterhead}
                  showFooterSignature={showFooterSignature}
                  systemSettings={systemSettings}
                  staffName={user ? user.name : undefined}
                  printedOn={printedOn}
                  lang={lang}
                  t={t}
                  isPreview={true}
                />
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}
