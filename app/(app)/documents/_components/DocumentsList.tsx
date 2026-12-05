"use client";

import { Card } from "@/components/ui/card";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DocumentRequestSummary } from "./DocumentRequestSummary";
import { DocumentRowActions } from "./DocumentRowActions";
import { DocumentStudentHeader } from "./DocumentStudentHeader";
import { DocumentStudentIdentity } from "./DocumentStudentIdentity";
import { DocumentPassportUpdateDetails } from "./DocumentPassportUpdateDetails";
import { DocumentTicketDetails } from "./DocumentTicketDetails";
import { DocumentVisaDetails } from "./DocumentVisaDetails";
import { DocumentLetterDetails } from "./DocumentLetterDetails";
import { DocumentDossierFiles } from "./DocumentDossierFiles";

export function DocumentsList({ state }: { state: DocumentsPageState }) {
  const { filteredRows, expandedDocId, getStudentForDoc, isStaff } = state;
  return (
    <>
      {filteredRows.map((r) => {
        const isExpanded = expandedDocId === r.id;
        const student = getStudentForDoc(r);
        const hasDynamicData = !!r.dynamic_data && r.dynamic_data.destination;

        return (
          <Card
            key={r.id}
            className={`p-4 sm:p-5 transition-colors ${
              isExpanded
                ? "ring-2 ring-primary/20 border-primary/40 bg-slate-50/40"
                : "hover:border-primary/30"
            }`}
            data-testid={`doc-row-${r.id}`}
          >
            {/* Summary Row */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3">
              <DocumentRequestSummary state={state} r={r} hasDynamicData={hasDynamicData} />

              {/* Row Action Buttons */}
              <DocumentRowActions state={state} r={r} isExpanded={isExpanded} />
            </div>

            {/* ── Dossier View (Inline Card for Admin & Staff ONLY) ──────── */}
            {isExpanded && isStaff && (
              <div
                className="mt-5 pt-5 border-t border-slate-200/80 space-y-5 animate-in fade-in-50 duration-200"
                data-testid={`dossier-card-${r.id}`}
              >
                <DocumentStudentHeader state={state} student={student} r={r} />

                {/* Student Details Grid */}
                <DocumentStudentIdentity state={state} student={student} r={r} />

                {/* Dynamic Data View for Update Passport Requests */}
                <DocumentPassportUpdateDetails state={state} r={r} />

                {/* Dynamic Data View for Ticket Requests */}
                <DocumentTicketDetails state={state} hasDynamicData={hasDynamicData} r={r} />

                {/* Dynamic Data View for Exit/Re-entry Visa Requests */}
                <DocumentVisaDetails state={state} r={r} student={student} />

                {/* Dynamic Data View for Letter of Enrollment Requests */}
                <DocumentLetterDetails state={state} r={r} />

                {/* Side-by-side Passport & Residency document preview cards */}
                <DocumentDossierFiles state={state} r={r} student={student} />
              </div>
            )}
          </Card>
        );
      })}
    </>
  );
}
