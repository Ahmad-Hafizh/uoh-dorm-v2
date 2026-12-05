"use client";

import axios from "axios";
import { useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Layers, Trash2, Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ComplaintCategory } from "../_lib/types";

/**
 * Category Management Modal (Admin Only)
 */
export function CategoryManagerModal({
  categories,
  onClose,
  onReload,
}: {
  categories: ComplaintCategory[];
  onClose(): void;
  onReload(): void;
}) {
  const { t } = useI18n();
  const [editingCat, setEditingCat] = useState<ComplaintCategory | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ComplaintCategory | null>(null);
  const [deleting, setDeleting] = useState(false);

  const startNew = () => {
    setEditingCat(null);
    setName("");
    setDescription("");
    setIsActive(true);
  };

  const startEdit = (c: ComplaintCategory) => {
    setEditingCat(c);
    setName(c.name);
    setDescription(c.description || "");
    setIsActive(c.is_active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingCat) {
        await api.patch(`/complaint-categories/${editingCat.id}`, {
          name: name.trim(),
          description: description.trim() || null,
          is_active: isActive,
        });
      } else {
        await api.post("/complaint-categories", {
          name: name.trim(),
          description: description.trim() || null,
          is_active: isActive,
        });
      }
      toast.success(t("complaints_category_saved"));
      startNew();
      onReload();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  const toggleCategoryActive = async (c: ComplaintCategory) => {
    try {
      await api.patch(`/complaint-categories/${c.id}`, { is_active: !c.is_active });
      onReload();
    } catch {}
  };

  const confirmDeleteCategory = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/complaint-categories/${deleteTarget.id}`);
      toast.success(t("complaints_category_deleted"));
      setDeleteTarget(null);
      onReload();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary shrink-0" />
              <span>{t("manage_categories")}</span>
            </DialogTitle>
            <DialogDescription>{t("complaints_categories_desc")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            {/* Form */}
            <form
              onSubmit={handleSave}
              className="space-y-3 rounded-2xl border border-border-subtle bg-slate-50/80 p-4"
            >
              <div className="text-xs font-semibold text-slate-800">
                {editingCat ? t("edit_category") : t("add_category")}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("category_name")}</Label>
                  <Input
                    required
                    placeholder={t("complaints_category_name_placeholder")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("category_description")}</Label>
                  <Input
                    placeholder={t("complaints_category_desc_placeholder")}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <Switch id="cat-active" checked={isActive} onCheckedChange={setIsActive} />
                  <Label htmlFor="cat-active" className="cursor-pointer text-xs">
                    {t("category_active")}
                  </Label>
                </div>

                <div className="flex w-full sm:w-auto items-center justify-end gap-2">
                  {editingCat && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={startNew}
                      disabled={saving}
                    >
                      {t("cancel")}
                    </Button>
                  )}
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : editingCat ? (
                      t("save")
                    ) : (
                      t("add")
                    )}
                  </Button>
                </div>
              </div>
            </form>

            {/* Categories List */}
            {categories.length === 0 ? (
              <EmptyState compact title={t("no_data")} />
            ) : (
              <>
                {/* Mobile Stacked Cards (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {categories.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-border-subtle bg-white p-3.5 shadow-control"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-sm text-slate-900">{c.name}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {c.description || "—"}
                          </div>
                        </div>
                        <Switch
                          checked={c.is_active}
                          onCheckedChange={() => toggleCategoryActive(c)}
                          aria-label={t("category_active")}
                        />
                      </div>
                      <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-slate-600"
                          aria-label={t("edit")}
                          onClick={() => startEdit(c)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          aria-label={t("delete")}
                          onClick={() => setDeleteTarget(c)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden overflow-hidden rounded-2xl border border-border-subtle md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("category_name")}</TableHead>
                        <TableHead>{t("category_description")}</TableHead>
                        <TableHead className="w-24 text-center">{t("category_active")}</TableHead>
                        <TableHead className="w-24 text-end">{t("actions")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {categories.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium text-slate-900">{c.name}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {c.description || "—"}
                          </TableCell>
                          <TableCell className="text-center">
                            <Switch
                              checked={c.is_active}
                              onCheckedChange={() => toggleCategoryActive(c)}
                              aria-label={t("category_active")}
                            />
                          </TableCell>
                          <TableCell className="text-end">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-slate-600"
                                aria-label={t("edit")}
                                onClick={() => startEdit(c)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                aria-label={t("delete")}
                                onClick={() => setDeleteTarget(c)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && !deleting && setDeleteTarget(null)}
        title={t("complaints_category_delete_title")}
        description={t("complaints_category_delete_desc").replace(
          "{name}",
          deleteTarget?.name || "",
        )}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={confirmDeleteCategory}
      />
    </>
  );
}
