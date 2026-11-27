"use client";

import axios from "axios";
import { useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  const { t, lang } = useI18n();
  const [editingCat, setEditingCat] = useState<ComplaintCategory | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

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
      toast.success(lang === "ar" ? "تم حفظ التصنيف" : "Category saved");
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

  const deleteCategory = async (id: string) => {
    if (!confirm(lang === "ar" ? "هل أنت متأكد من حذف هذا التصنيف؟" : "Delete this category?"))
      return;
    try {
      await api.delete(`/complaint-categories/${id}`);
      toast.success(lang === "ar" ? "تم حذف التصنيف" : "Category deleted");
      onReload();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            {t("manage_categories")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* Form */}
          <form
            onSubmit={handleSave}
            className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
          >
            <div className="font-semibold text-xs text-slate-800">
              {editingCat ? t("edit_category") : t("add_category")}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">{t("category_name")}</Label>
                <Input
                  required
                  placeholder="مثال: التكييف والتهوية (HVAC)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-xs bg-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("category_description")}</Label>
                <Input
                  placeholder="وصف مختصر لمجال الأعطال..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="text-xs bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <Switch id="cat-active" checked={isActive} onCheckedChange={setIsActive} />
                <Label htmlFor="cat-active" className="text-xs cursor-pointer">
                  {t("category_active")}
                </Label>
              </div>

              <div className="flex items-center gap-2">
                {editingCat && (
                  <Button type="button" variant="outline" size="sm" onClick={startNew}>
                    {t("cancel")}
                  </Button>
                )}
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editingCat ? t("save") : t("add")}
                </Button>
              </div>
            </div>
          </form>

          {/* Categories List */}
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 border-b text-slate-600 font-semibold">
                <tr>
                  <th className="px-3 py-2 text-start">{t("category_name")}</th>
                  <th className="px-3 py-2 text-start">{t("category_description")}</th>
                  <th className="px-3 py-2 text-center w-20">{t("category_active")}</th>
                  <th className="px-3 py-2 text-end w-20">
                    {lang === "ar" ? "إجراءات" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 font-medium text-slate-900">{c.name}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{c.description || "—"}</td>
                    <td className="px-3 py-2.5 text-center">
                      <Switch
                        checked={c.is_active}
                        onCheckedChange={() => toggleCategoryActive(c)}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-end">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-slate-600"
                          onClick={() => startEdit(c)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-destructive"
                          onClick={() => deleteCategory(c.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
