"use client";

import { useAuth } from "@/context/AuthContext";
import { FormEditorView } from "../_components/FormEditorView";
import { FormsPageSkeleton } from "../_components/FormsPageSkeleton";

export default function NewFormPage() {
  const { user } = useAuth();
  if (user === null) return <FormsPageSkeleton />;
  if (!user || (user.role !== "admin" && user.role !== "staff")) return null;
  return <FormEditorView initial={null} />;
}
