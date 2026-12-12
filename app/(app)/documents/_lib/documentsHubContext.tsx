"use client";

import React from "react";
import type { DocumentTypeItem, DocumentsContextData, FormDataValues } from "./types";

export interface DocumentsHubContextValue {
  documentTypes: DocumentTypeItem[];
  documentsContext: DocumentsContextData | null;
  reloadContext: () => Promise<void>;
  preselectedServiceCode: string | null;
  preselectedPrefill: Partial<FormDataValues> | null;
  clearPreselectedService: () => void;
  openNewRequestWithCode: (code: string, prefill?: Partial<FormDataValues>) => void;
  setAddStudentDocOpen: (open: boolean) => void;
}

const DocumentsHubContext = React.createContext<DocumentsHubContextValue | null>(null);

export function DocumentsHubProvider({
  value,
  children,
}: {
  value: DocumentsHubContextValue;
  children: React.ReactNode;
}) {
  return (
    <DocumentsHubContext.Provider value={value}>{children}</DocumentsHubContext.Provider>
  );
}

export function useDocumentsHubContext(): DocumentsHubContextValue | null {
  return React.useContext(DocumentsHubContext);
}
