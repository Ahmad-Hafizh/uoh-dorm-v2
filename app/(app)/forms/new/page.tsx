"use client";

import { useAuth } from "@/context/AuthContext";
import { FormEditorView } from "../_components/FormEditorView";
import { FormsPageSkeleton } from "../_components/FormsPageSkeleton";

export default function NewFormPage() {
  const { user, hasScope } = useAuth();
  if (user === null) return <FormsPageSkeleton />;
  if (!user || !hasScope("forms:manage")) return null;
  return <FormEditorView initial={null} />;
}
