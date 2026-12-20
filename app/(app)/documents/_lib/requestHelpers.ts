import {
  getServiceMeta,
  normalizeSaudiIban,
  SAUDI_IBAN_REGEX,
  type ServiceCategory,
  type ServiceEligibility,
  type ServiceMeta,
  toCatalogServiceCode,
} from "@/lib/documents/service-registry";
import { AIRPORTS, type Airport } from "./airports";
import type {
  DocumentTypeItem,
  DocumentsContextData,
  DynamicData,
  FormDataValues,
} from "./types";
import type { EditFormDataValues } from "./editDocumentRequest";

export function isStipendDisbursementRequest(
  req:
    | {
        request_type?: string | null;
        documentType?: { code?: string | null } | null;
      }
    | null
    | undefined,
): boolean {
  if (!req) return false;
  const code = req.documentType?.code || req.request_type || "";
  return toCatalogServiceCode(code) === "STIPEND_DISBURSEMENT";
}

export interface CatalogServiceItem {
  id: string;
  code: string;
  legacyCode: string;
  category: ServiceCategory;
  sortOrder: number;
  nameEn: string;
  nameAr: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  isOpen: boolean;
  allowMultiple: boolean;
  requiresAttachment: boolean;
  requiresIdentityVaultDocs: boolean;
  usesIbanVault: boolean;
  eligibility: ServiceEligibility;
  docType: DocumentTypeItem;
  meta: ServiceMeta | undefined;
}

export function buildCatalogServices(documentTypes: DocumentTypeItem[]): CatalogServiceItem[] {
  return documentTypes
    .filter((dt) => dt.active && dt.canRequest)
    .map((dt) => {
      const meta = getServiceMeta(dt.code);
      const rawCategory = (dt.category || meta?.category || "GENERAL").toUpperCase();
      const category: ServiceCategory =
        rawCategory === "TRAVEL" ||
        rawCategory === "FINANCIAL" ||
        rawCategory === "IMMIGRATION" ||
        rawCategory === "ACADEMIC" ||
        rawCategory === "GENERAL"
          ? rawCategory
          : "GENERAL";
      const eligibility: ServiceEligibility =
        meta?.eligibility ?? (dt.iqomahOnly ? "IQOMAH_ONLY" : "ALL");
      return {
        id: dt.id,
        code: toCatalogServiceCode(dt.code),
        legacyCode: meta?.legacyCode ?? dt.code.toLowerCase(),
        category,
        sortOrder: dt.sortOrder ?? meta?.sortOrder ?? 100,
        nameEn: dt.nameEn || meta?.nameEn || dt.code,
        nameAr: dt.nameAr ?? meta?.nameAr ?? null,
        descriptionEn: dt.descriptionEn ?? null,
        descriptionAr: dt.descriptionAr ?? null,
        isOpen: dt.isOpen,
        allowMultiple: dt.allowMultiple,
        requiresAttachment: dt.requiresAttachment,
        requiresIdentityVaultDocs: meta?.requiresIdentityVaultDocs ?? false,
        usesIbanVault: meta?.usesIbanVault ?? false,
        eligibility,
        docType: dt,
        meta,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn));
}

export function getServiceSoftBlockReason(
  service: Pick<CatalogServiceItem, "eligibility" | "isOpen" | "code">,
  residencyType: "IQOMAH" | "VISITOR" | "NONE",
  hasActiveRequest: boolean,
): "ACTIVE_REQUEST" | "CLOSED" | "IQOMAH_ONLY" | "VISITOR_ONLY" | "NO_RESIDENCY" | null {
  if (hasActiveRequest) return "ACTIVE_REQUEST";
  if (!service.isOpen) return "CLOSED";
  if (service.eligibility === "IQOMAH_ONLY") {
    if (residencyType === "NONE") return "NO_RESIDENCY";
    if (residencyType !== "IQOMAH") return "IQOMAH_ONLY";
  }
  if (service.eligibility === "VISITOR_ONLY") {
    if (residencyType === "NONE") return "NO_RESIDENCY";
    if (residencyType !== "VISITOR") return "VISITOR_ONLY";
  }
  return null;
}

export function findAirportByValue(value?: string | null): Airport | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  const prefixMatch = upper.match(/^([A-Z]{3})(?:\s|-|$)/);
  if (prefixMatch) {
    const code = prefixMatch[1];
    const byCode = AIRPORTS.find(
      (a) => a.code === code || a.aliases?.some((al) => al.toUpperCase() === code),
    );
    if (byCode) return byCode;
  }
  return (
    AIRPORTS.find(
      (a) =>
        a.code === upper ||
        a.aliases?.some((al) => al.toUpperCase() === upper) ||
        upper.includes(`(${a.code})`),
    ) || null
  );
}

export function buildSuggestedItinerary(
  airport: Airport | null,
  canonicalCode: string,
  fallbackDestination?: string,
): string {
  const cityOrCountry = airport
    ? `${airport.cityAr} (${airport.countryAr})`
    : fallbackDestination || "";
  if (!cityOrCountry) return "";
  if (canonicalCode === "ONE_WAY_TICKET") {
    return `حائل - الرياض - ${cityOrCountry}`;
  }
  return `حائل - الرياض - ${cityOrCountry} - الرياض - حائل`;
}

export function resolveEffectiveResidencyType(
  documentsContext: DocumentsContextData | null | undefined,
  studentProfile: {
    residency_type?: string | null;
    residencyType?: string | null;
    residency_number?: string | null;
    residencyNumber?: string | null;
  } | null | undefined,
): "IQOMAH" | "VISITOR" | "NONE" {
  if (documentsContext) return documentsContext.residencyType;
  const num = studentProfile?.residency_number || studentProfile?.residencyNumber || "";
  const raw = studentProfile?.residency_type || studentProfile?.residencyType;
  if (num) {
    return num.startsWith("2") ? "IQOMAH" : "VISITOR";
  }
  if (raw === "IQOMAH") return "IQOMAH";
  if (raw === "STUDENT_VISA" || raw === "VISITOR") return "VISITOR";
  return "NONE";
}

export interface BuildPayloadResult {
  ok: true;
  dynamicData: DynamicData | null;
  attachmentFileIds: string[];
}

export interface BuildPayloadError {
  ok: false;
  errorMessage: string;
}

type SharedFormInput = Omit<EditFormDataValues, never> | FormDataValues;

export function buildAndValidateServicePayload(
  rawCode: string,
  values: SharedFormInput,
  opts: {
    isEdit: boolean;
    studentResidencyExpiry: string;
    visaValidityExceeded: boolean;
    t: (key: string) => string;
  },
): BuildPayloadResult | BuildPayloadError {
  const canonical = toCatalogServiceCode(rawCode);
  const { isEdit, studentResidencyExpiry, visaValidityExceeded, t } = opts;

  if (canonical === "RETURN_TICKET") {
    const airport = findAirportByValue(values.destination);
    const country = values.destination_country?.trim() || airport?.country || "";
    const airportCode = (values.destination_airport_code?.trim() || airport?.iata || "").toUpperCase();
    const itinerary = values.itinerary?.trim() || "";
    if (!country || !/^[A-Z]{3}$/.test(airportCode)) {
      return { ok: false, errorMessage: t("select_destination") };
    }
    if (!itinerary) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_ticket_itinerary")),
      };
    }
    if (!values.departure_date) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("departure_date")),
      };
    }
    if (!values.return_date || values.return_date <= values.departure_date) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("return_date")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        destination_country: country,
        destination_airport_code: airportCode,
        itinerary,
        departure_date: values.departure_date,
        return_date: values.return_date,
        origin: "Hail (HAS)",
        destination:
          values.destination || (airport ? `${airport.iata} - ${airport.city}, ${airport.country}` : country),
        trip_type: "round_trip",
      },
      attachmentFileIds: [],
    };
  }

  if (canonical === "ONE_WAY_TICKET") {
    const airport = findAirportByValue(values.destination);
    const country = values.destination_country?.trim() || airport?.country || "";
    const airportCode = (values.destination_airport_code?.trim() || airport?.iata || "").toUpperCase();
    const itinerary = values.itinerary?.trim() || "";
    if (!country || !/^[A-Z]{3}$/.test(airportCode)) {
      return { ok: false, errorMessage: t("select_destination") };
    }
    if (!itinerary) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_ticket_itinerary")),
      };
    }
    if (!values.departure_date) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("departure_date")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        destination_country: country,
        destination_airport_code: airportCode,
        itinerary,
        departure_date: values.departure_date,
      },
      attachmentFileIds: [],
    };
  }

  if (canonical === "TICKET_REIMBURSEMENT") {
    if (!values.travel_date) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_travel_date")),
      };
    }
    const paid = Number(values.paid_amount);
    if (!Number.isFinite(paid) || paid <= 0) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_paid_amount")),
      };
    }
    const currency = (values.paid_currency || "").trim().toUpperCase();
    if (currency.length < 2) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_paid_currency")),
      };
    }
    const sar = Number(values.sar_amount);
    if (!Number.isFinite(sar) || sar <= 0) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_sar_amount")),
      };
    }
    const iban = normalizeSaudiIban(values.iban || "");
    if (!SAUDI_IBAN_REGEX.test(iban)) {
      return { ok: false, errorMessage: t("doc_iban_invalid") };
    }
    if (!values.ticket_file_id) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_ticket_invoice_file")),
      };
    }
    if (!values.iban_file_id) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_iban_letter_label")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        travel_date: values.travel_date,
        paid_amount: paid,
        paid_currency: currency,
        sar_amount: sar,
        iban,
        ticket_file_id: values.ticket_file_id,
        iban_file_id: values.iban_file_id,
        save_iban_to_vault: Boolean(values.save_iban_to_vault),
      },
      attachmentFileIds: [values.ticket_file_id, values.iban_file_id],
    };
  }

  if (canonical === "ARRIVAL_ALLOWANCE") {
    const iban = normalizeSaudiIban(values.iban || "");
    if (!SAUDI_IBAN_REGEX.test(iban)) {
      return { ok: false, errorMessage: t("doc_iban_invalid") };
    }
    if (!values.iban_file_id) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_iban_letter_label")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        iban,
        iban_file_id: values.iban_file_id,
        save_iban_to_vault: Boolean(values.save_iban_to_vault),
      },
      attachmentFileIds: [values.iban_file_id],
    };
  }

  if (canonical === "GRADUATION_ALLOWANCE") {
    if (!values.graduation_certificate_file_id) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_graduation_cert_file")),
      };
    }
    const iban = normalizeSaudiIban(values.iban || "");
    if (!SAUDI_IBAN_REGEX.test(iban)) {
      return { ok: false, errorMessage: t("doc_iban_invalid") };
    }
    if (!values.iban_file_id) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_iban_letter_label")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        graduation_certificate_file_id: values.graduation_certificate_file_id,
        iban,
        iban_file_id: values.iban_file_id,
        save_iban_to_vault: Boolean(values.save_iban_to_vault),
      },
      attachmentFileIds: [values.graduation_certificate_file_id, values.iban_file_id],
    };
  }

  if (canonical === "STIPEND_DISBURSEMENT") {
    const stipendReason = values.stipend_reason || "NEW_STUDENT_MONTHLY";
    const college = (values.college || "").trim();
    const major = (values.major || "").trim();
    const lastStipendReceived = (values.last_stipend_received || "").trim();
    const requestReason = (values.request_reason || "").trim();
    const petitionText = (values.petition_text || "").trim();
    const rawIban = (values.iban || "").trim();
    const normalizedIban = rawIban ? normalizeSaudiIban(rawIban) : "";

    if (!college) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_stipend_college")),
      };
    }
    if (!major) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_stipend_major")),
      };
    }
    if (stipendReason === "BACKPAY_MULTI_MONTH") {
      if (!lastStipendReceived) {
        return {
          ok: false,
          errorMessage: t("doc_field_required").replace("{field}", t("doc_stipend_last_received")),
        };
      }
      if (requestReason.length < 10) {
        return { ok: false, errorMessage: t("doc_stipend_reason_min_10") };
      }
    } else if (petitionText.length < 10) {
      return { ok: false, errorMessage: t("doc_stipend_petition_min_10") };
    }
    if (normalizedIban && !SAUDI_IBAN_REGEX.test(normalizedIban)) {
      return { ok: false, errorMessage: t("doc_iban_invalid") };
    }

    return {
      ok: true,
      dynamicData: {
        stipend_reason: stipendReason,
        college,
        major,
        ...(lastStipendReceived ? { last_stipend_received: lastStipendReceived } : {}),
        ...(requestReason ? { request_reason: requestReason } : {}),
        ...(petitionText ? { petition_text: petitionText } : {}),
        ...(normalizedIban ? { iban: normalizedIban } : {}),
        ...(values.iban_file_id ? { iban_file_id: values.iban_file_id } : {}),
        ...(values.iban_file_id ? { save_iban_to_vault: Boolean(values.save_iban_to_vault) } : {}),
      },
      attachmentFileIds: values.iban_file_id ? [values.iban_file_id] : [],
    };
  }

  if (canonical === "STUDENT_AID") {
    const aidReason = (values.aid_reason || "").trim();
    if (aidReason.length < 5) {
      return { ok: false, errorMessage: t("doc_reason_min_length") };
    }
    const iban = normalizeSaudiIban(values.iban || "");
    if (!SAUDI_IBAN_REGEX.test(iban)) {
      return { ok: false, errorMessage: t("doc_iban_invalid") };
    }
    if (!values.iban_file_id) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_iban_letter_label")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        aid_reason: aidReason,
        iban,
        iban_file_id: values.iban_file_id,
        save_iban_to_vault: Boolean(values.save_iban_to_vault),
      },
      attachmentFileIds: [values.iban_file_id],
    };
  }

  if (canonical === "RESIDENCY") {
    if (!values.current_expiry_date) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_current_expiry_date")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        current_expiry_date: values.current_expiry_date,
      },
      attachmentFileIds: [],
    };
  }

  if (canonical === "EXIT_REENTRY_VISA") {
    if (values.exit_date && values.return_date && values.return_date <= values.exit_date) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_return_date_planned")),
      };
    }
    if (values.visa_validity_type === "return_before" && !values.return_to_ksa_before) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("return_to_ksa_before")),
      };
    }
    if (values.visa_validity_type === "duration_days") {
      const days = Number(values.duration_days);
      if (!Number.isInteger(days) || days < 1 || days > 90) {
        return {
          ok: false,
          errorMessage: t("doc_field_required").replace("{field}", t("duration_in_days")),
        };
      }
    }
    if (visaValidityExceeded) {
      return { ok: false, errorMessage: t("visa_validity_exceeded_desc") };
    }
    return {
      ok: true,
      dynamicData: {
        ...(values.exit_date ? { exit_date: values.exit_date } : {}),
        ...(values.return_date ? { return_date: values.return_date } : {}),
        visa_validity_type: values.visa_validity_type,
        return_to_ksa_before:
          values.visa_validity_type === "return_before" ? values.return_to_ksa_before : null,
        duration_days:
          values.visa_validity_type === "duration_days" ? Number(values.duration_days) : undefined,
        resident_id_expiry: studentResidencyExpiry,
      },
      attachmentFileIds: values.attachment_file_ids,
    };
  }

  if (canonical === "FINAL_EXIT_VISA") {
    if (!values.pledge_accepted) {
      return { ok: false, errorMessage: t("doc_final_exit_pledge_required") };
    }
    return {
      ok: true,
      dynamicData: {
        pledge_accepted: true,
      },
      attachmentFileIds: [],
    };
  }

  if (canonical === "VISITOR_ID_RENEWAL") {
    if (!values.current_expiry_date) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_current_expiry_date")),
      };
    }
    const files = (values.educational_visa_file_ids || []).filter(Boolean);
    if (files.length === 0 || files.length > 5) {
      return { ok: false, errorMessage: t("doc_educational_visa_required") };
    }
    return {
      ok: true,
      dynamicData: {
        current_expiry_date: values.current_expiry_date,
        educational_visa_file_ids: files,
      },
      attachmentFileIds: files,
    };
  }

  if (canonical === "SEMESTER_DEFERRAL" || canonical === "SEMESTER_WITHDRAWAL") {
    const reason = (values.reason || "").trim();
    if (reason.length < 5) {
      return { ok: false, errorMessage: t("doc_reason_min_length") };
    }
    return {
      ok: true,
      dynamicData: {
        semester: values.semester || "FIRST",
        reason,
      },
      attachmentFileIds: values.attachment_file_ids,
    };
  }

  if (canonical === "EXTERNAL_UNIVERSITY_TRANSFER") {
    const targetUni = (values.target_university || "").trim();
    if (!targetUni) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_target_university")),
      };
    }
    if (targetUni === "OTHER" && !values.target_university_other?.trim()) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_target_university_other")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        target_university: targetUni,
        target_university_other:
          targetUni === "OTHER" ? values.target_university_other.trim() : null,
      },
      attachmentFileIds: values.attachment_file_ids,
    };
  }

  if (canonical === "INTERNAL_MAJOR_TRANSFER") {
    const currentMajor = (values.current_major || "").trim();
    const targetMajor = (values.target_major || "").trim();
    if (!currentMajor) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_current_major")),
      };
    }
    if (!targetMajor) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("doc_target_major")),
      };
    }
    if (currentMajor.toLowerCase() === targetMajor.toLowerCase()) {
      return { ok: false, errorMessage: t("doc_major_must_differ") };
    }
    return {
      ok: true,
      dynamicData: {
        current_major: currentMajor,
        target_major: targetMajor,
      },
      attachmentFileIds: values.attachment_file_ids,
    };
  }

  if (canonical === "CAR_PURCHASE_LETTER") {
    const hasLicense = Boolean(values.has_international_license);
    const licFile = hasLicense ? values.international_license_file_id : null;
    return {
      ok: true,
      dynamicData: {
        has_international_license: hasLicense,
        ...(licFile ? { international_license_file_id: licFile } : {}),
      },
      attachmentFileIds: licFile ? [licFile] : [],
    };
  }

  if (canonical === "PASSPORT") {
    if (
      !values.new_passport_number?.trim() ||
      !values.date_of_issue ||
      !values.date_of_expiry ||
      !values.issuing_office?.trim()
    ) {
      return { ok: false, errorMessage: t("doc_fill_passport_fields") };
    }
    if (!isEdit && !values.passport_file) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("new_passport_file")),
      };
    }
    return {
      ok: true,
      dynamicData: {
        new_passport_number: values.new_passport_number.trim(),
        date_of_issue: values.date_of_issue,
        date_of_expiry: values.date_of_expiry,
        issuing_office: values.issuing_office.trim(),
        passport_file: values.passport_file,
        passport_file_id: values.passport_file,
      },
      attachmentFileIds: values.passport_file ? [values.passport_file] : [],
    };
  }

  if (canonical === "LETTER_OF_ENROLLMENT") {
    if (!values.addressed_to?.trim()) {
      return {
        ok: false,
        errorMessage: t("doc_field_required").replace("{field}", t("addressed_to")),
      };
    }
    if (values.addressed_to === "Other" && !values.addressed_to_other?.trim()) {
      return { ok: false, errorMessage: t("specify_institution") };
    }
    return {
      ok: true,
      dynamicData: {
        addressed_to: values.addressed_to,
        addressed_to_other:
          values.addressed_to === "Other" ? values.addressed_to_other.trim() : null,
        letter_language: values.letter_language || "ar",
        delivery_method: values.delivery_method || "softcopy",
        ...(values.purpose?.trim() ? { purpose: values.purpose.trim() } : {}),
      },
      attachmentFileIds: [],
    };
  }

  return {
    ok: true,
    dynamicData: values.purpose?.trim() ? { purpose: values.purpose.trim() } : null,
    attachmentFileIds: values.attachment_file_ids,
  };
}
