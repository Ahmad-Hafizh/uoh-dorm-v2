"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { MessageSquareWarning, Loader2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { ComplaintPriority } from "../_lib/types";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

export function NewTicketDialog({ state }: { state: ComplaintsPageState }) {
  const {
    openNew,
    setOpenNew,
    t,
    submitTicket,
    form,
    setForm,
    categories,
    isStaff,
    submitting,
  } = state;

  return (
    <Dialog open={openNew} onOpenChange={(o) => !submitting && setOpenNew(o)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquareWarning className="h-5 w-5 text-primary shrink-0" />
            <span>{t("new_ticket")}</span>
          </DialogTitle>
          <DialogDescription>{t("complaints_new_ticket_desc")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submitTicket} className="space-y-4 pt-2" data-testid="complaint-form">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                {t("complaint_category")} <span className="text-rose-600">*</span>
              </Label>
              <Select
                value={form.category_id}
                onValueChange={(v) => setForm({ ...form, category_id: v })}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder={t("complaint_category")} />
                </SelectTrigger>
                <SelectContent>
                  {categories
                    .filter((c) => (isStaff ? true : c.is_active))
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">{t("priority")}</Label>
              <Select
                value={form.priority}
                onValueChange={(v) => setForm({ ...form, priority: v as ComplaintPriority })}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">{t("priority_low")}</SelectItem>
                  <SelectItem value="MEDIUM">{t("priority_medium")}</SelectItem>
                  <SelectItem value="HIGH">{t("priority_high")}</SelectItem>
                  <SelectItem value="URGENT">{t("priority_urgent")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              {t("title")} <span className="text-rose-600">*</span>
            </Label>
            <Input
              required
              placeholder={t("complaints_title_placeholder")}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">{t("location_details")}</Label>
            <Input
              placeholder={t("location_placeholder")}
              value={form.location_details}
              onChange={(e) => setForm({ ...form, location_details: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              {t("description")} <span className="text-rose-600">*</span>
            </Label>
            <Textarea
              required
              rows={4}
              placeholder={t("complaints_desc_placeholder")}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          {/* Attachments */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">{t("attachments")}</Label>
            <FileUpload
              kind="complaint"
              value={form.attachments[0] || null}
              onChange={(fileId) => setForm({ ...form, attachments: fileId ? [fileId] : [] })}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setOpenNew(false)}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto"
              data-testid="complaint-submit"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t("perm_submitting")}</span>
                </>
              ) : (
                t("submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
