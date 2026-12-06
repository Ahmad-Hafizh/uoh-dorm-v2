"use client";

import type { ReactNode } from "react";
import { AlertTriangle, HelpCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "default";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "destructive",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent className="max-w-md rounded-2xl" data-testid="confirm-dialog">
        <DialogHeader className="space-y-3">
          <div className="flex items-start gap-3">
            <div
              className={
                variant === "destructive"
                  ? "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-600"
                  : "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-primary"
              }
            >
              {variant === "destructive" ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <HelpCircle className="h-5 w-5" />
              )}
            </div>
            <div className="space-y-1 text-start">
              <DialogTitle className="text-base font-semibold text-slate-900">
                {title}
              </DialogTitle>
              {description &&
                (typeof description === "string" ? (
                  <DialogDescription className="text-sm text-slate-500">
                    {description}
                  </DialogDescription>
                ) : (
                  <DialogDescription asChild>
                    <div className="text-sm text-slate-500">{description}</div>
                  </DialogDescription>
                ))}
            </div>
          </div>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="w-full sm:w-auto"
            data-testid="confirm-dialog-cancel"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant === "destructive" ? "destructive" : "default"}
            onClick={onConfirm}
            disabled={loading}
            className="w-full sm:w-auto"
            data-testid="confirm-dialog-confirm"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
