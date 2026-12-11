"use client";

import { useMemo } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Lock,
  Search,
  ShieldAlert,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/documents/service-registry";
import { getServiceSoftBlockReason } from "../_lib/requestHelpers";
import type { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";

const CATEGORY_LABEL_MAP: Record<ServiceCategory, string> = {
  TRAVEL: "doc_category_travel",
  FINANCIAL: "doc_category_financial",
  IMMIGRATION: "doc_category_immigration",
  ACADEMIC: "doc_category_academic",
  GENERAL: "doc_category_general",
};

export function NewRequestTypeSelect({ state }: { state: NewDocumentRequestState }) {
  const {
    t,
    lang,
    step,
    setStep,
    catalogServices,
    selectedCategory,
    setSelectedCategory,
    serviceSearch,
    setServiceSearch,
    selectService,
    selectedService,
    selectedDocTypeName,
    residencyType,
    activeRequestCodes,
    hasActiveRequest,
    softBlockReason,
  } = state;

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return catalogServices.filter((svc) => {
      if (selectedCategory !== "ALL" && svc.category !== selectedCategory) return false;
      if (!q) return true;
      const descEn = svc.descriptionEn || t(`doc_svc_desc_${svc.code}`);
      const descAr = svc.descriptionAr || "";
      return (
        svc.nameEn.toLowerCase().includes(q) ||
        (svc.nameAr || "").toLowerCase().includes(q) ||
        svc.code.toLowerCase().includes(q) ||
        descEn.toLowerCase().includes(q) ||
        descAr.toLowerCase().includes(q)
      );
    });
  }, [catalogServices, selectedCategory, serviceSearch, t]);

  if (step === "FORM" && selectedService) {
    return (
      <div className="space-y-3">
        {/* Selected Service Summary Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-blue-50/50 px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className="rounded-full bg-white text-primary border-primary/25 type-badge"
              >
                {t(CATEGORY_LABEL_MAP[selectedService.category])}
              </Badge>
              {selectedService.eligibility === "IQOMAH_ONLY" && (
                <Badge
                  variant="outline"
                  className="rounded-full bg-sky-50 text-sky-700 border-sky-200 type-badge"
                >
                  {t("doc_badge_iqomah_only")}
                </Badge>
              )}
              {selectedService.eligibility === "VISITOR_ONLY" && (
                <Badge
                  variant="outline"
                  className="rounded-full bg-sky-50 text-sky-700 border-sky-200 type-badge"
                >
                  {t("doc_badge_visitor_only")}
                </Badge>
              )}
            </div>
            <div className="type-section-title font-bold text-slate-900 truncate">
              {selectedDocTypeName}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setStep("PICKER")}
            className="gap-1.5 shrink-0"
            data-testid="change-service-btn"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl-flip" />
            <span>{t("doc_hub_change_service")}</span>
          </Button>
        </div>

        {/* Soft-Block / Active Request Banners */}
        {hasActiveRequest && (
          <Alert
            variant="warning"
            size="slim"
            className="border-amber-300 bg-amber-50 text-amber-900"
            data-testid="active-request-alert"
          >
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <div>
              <AlertTitle className="font-semibold text-amber-900">
                {t("active_request_exists")}
              </AlertTitle>
              <AlertDescription className="type-meta leading-relaxed text-amber-800 mt-0.5">
                {t("doc_active_request_type_desc").replace("{type}", selectedDocTypeName)}
              </AlertDescription>
            </div>
          </Alert>
        )}

        {!hasActiveRequest && softBlockReason && (
          <Alert
            variant={softBlockReason === "CLOSED" ? "warning" : "destructive"}
            size="slim"
            data-testid="service-softblock-alert"
          >
            {softBlockReason === "CLOSED" ? (
              <Lock className="h-4 w-4" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            <div>
              <AlertTitle className="font-semibold">
                {softBlockReason === "CLOSED"
                  ? t("doc_types_closed")
                  : softBlockReason === "IQOMAH_ONLY"
                    ? t("doc_badge_iqomah_only")
                    : softBlockReason === "VISITOR_ONLY"
                      ? t("doc_badge_visitor_only")
                      : t("doc_preflight_residency_none")}
              </AlertTitle>
              <AlertDescription className="type-meta leading-relaxed mt-0.5">
                {softBlockReason === "CLOSED"
                  ? t("doc_softblock_closed")
                  : softBlockReason === "IQOMAH_ONLY"
                    ? t("doc_softblock_iqomah_only")
                    : softBlockReason === "VISITOR_ONLY"
                      ? t("doc_softblock_visitor_only")
                      : t("doc_softblock_no_residency")}
              </AlertDescription>
            </div>
          </Alert>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="service-hub-picker">
      {/* Toolbar Search Bar (DESIGN.md: rounded-full inside card) */}
      <div className="relative">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          value={serviceSearch}
          onChange={(e) => setServiceSearch(e.target.value)}
          placeholder={t("doc_hub_search_placeholder")}
          className="rounded-full bg-slate-100/80 border-transparent ps-9 focus-visible:bg-white focus-visible:border-slate-200"
          data-testid="service-hub-search"
        />
      </div>

      {/* 5-Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5" role="tablist">
        <Button
          type="button"
          size="sm"
          variant={selectedCategory === "ALL" ? "default" : "outline"}
          onClick={() => setSelectedCategory("ALL")}
          className="h-8 px-3 text-xs"
          data-testid="category-pill-ALL"
        >
          {t("doc_category_all")}
        </Button>
        {SERVICE_CATEGORIES.map((cat) => (
          <Button
            key={cat.key}
            type="button"
            size="sm"
            variant={selectedCategory === cat.key ? "default" : "outline"}
            onClick={() => setSelectedCategory(cat.key)}
            className="h-8 px-3 text-xs"
            data-testid={`category-pill-${cat.key}`}
          >
            {t(cat.i18nKey)}
          </Button>
        ))}
      </div>

      {/* Dynamic Service Cards */}
      {filteredServices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-8 px-4 text-center">
          <p className="type-body text-slate-600">{t("doc_hub_no_services")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[54dvh] overflow-y-auto pe-1">
          {filteredServices.map((svc) => {
            const hasActive = activeRequestCodes.has(svc.code);
            const blockReason = getServiceSoftBlockReason(svc, residencyType, hasActive);
            const title = lang === "ar" ? svc.nameAr || svc.nameEn : svc.nameEn;
            const fallbackDescKey = `doc_svc_desc_${svc.code}`;
            const translatedDesc = t(fallbackDescKey);
            const desc =
              (lang === "ar" ? svc.descriptionAr : svc.descriptionEn) ||
              (translatedDesc !== fallbackDescKey ? translatedDesc : "");

            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => selectService(svc.code)}
                data-testid={`service-card-${svc.code}`}
                className={`group flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-start transition-all ${
                  blockReason
                    ? "border-slate-200 bg-slate-50/80 opacity-80 hover:border-slate-300"
                    : "border-slate-200 bg-white shadow-xs hover:border-primary/40 hover:bg-blue-50/30"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="type-body font-semibold text-slate-900 leading-snug">
                      {title}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-primary transition-colors rtl-flip mt-0.5" />
                  </div>
                  {desc && (
                    <p className="type-meta text-slate-500 leading-relaxed line-clamp-2">{desc}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 type-badge font-semibold border ${
                      svc.isOpen
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : "bg-slate-100 border-slate-200 text-slate-600"
                    }`}
                  >
                    {svc.isOpen ? t("doc_types_open") : t("doc_types_closed")}
                  </span>

                  {hasActive && (
                    <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 type-badge font-semibold text-amber-700">
                      {t("doc_badge_active_request")}
                    </span>
                  )}

                  {svc.eligibility === "IQOMAH_ONLY" && (
                    <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 type-badge font-semibold text-sky-700">
                      {t("doc_badge_iqomah_only")}
                    </span>
                  )}

                  {svc.eligibility === "VISITOR_ONLY" && (
                    <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 type-badge font-semibold text-sky-700">
                      {t("doc_badge_visitor_only")}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
