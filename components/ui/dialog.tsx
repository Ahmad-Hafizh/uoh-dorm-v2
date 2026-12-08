"use client";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import { useI18nOptional } from "@/context/I18nContext";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

/**
 * Official UOH Dorm v2.1 Dialog Size Scale (Desktop `sm+` max-width).
 * On mobile (`< sm`), dialogs default to full-width Bottom Sheets (`mobileStyle="sheet"`).
 */
export type DialogSize = "sm" | "md" | "lg" | "xl" | "2xl";

const DIALOG_SIZE_SHEET_CLASSES: Record<DialogSize, string> = {
  sm: "sm:max-w-md", // 28rem (448px) — Confirms, short alerts, quick single-field actions
  md: "sm:max-w-lg", // 32rem (512px) — Standard forms & updates (default)
  lg: "sm:max-w-xl", // 36rem (576px) — Detail dialogs, tabbed settings
  xl: "sm:max-w-3xl", // 48rem (768px) — Wide tables, category managers, print previews
  "2xl": "sm:max-w-[58rem]", // 58rem (928px) — Split-pane helpdesk & multi-pane workspaces
};

const DIALOG_SIZE_CENTER_CLASSES: Record<DialogSize, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-xl",
  xl: "max-w-3xl",
  "2xl": "max-w-[58rem]",
};

interface DialogSheetDragContextValue {
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => void;
}

const DialogSheetDragContext = React.createContext<DialogSheetDragContextValue | null>(null);

/**
 * Interactive swipe-to-dismiss grabber handle for mobile Bottom Sheets (`< sm`).
 * Automatically rendered by `DialogContent` unless `hideGrabber` is set;
 * custom full-bleed (`p-0`) dialogs can mount `<DialogSheetGrabber />` directly.
 */
const DialogSheetGrabber = ({ className }: { className?: string }) => {
  const drag = React.useContext(DialogSheetDragContext);
  return (
    <div
      role="presentation"
      onPointerDown={drag?.onPointerDown}
      onPointerMove={drag?.onPointerMove}
      onPointerUp={drag?.onPointerUp}
      onPointerCancel={drag?.onPointerCancel}
      className={cn(
        "flex w-full shrink-0 touch-none select-none items-center justify-center py-2.5 -mt-2 cursor-grab active:cursor-grabbing sm:hidden",
        className,
      )}
      data-testid="dialog-sheet-grabber"
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-10 rounded-full bg-slate-300/90 transition-colors active:bg-slate-400"
      />
    </div>
  );
};
DialogSheetGrabber.displayName = "DialogSheetGrabber";

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    hideCloseButton?: boolean;
    /** Consistent desktop dialog width token. Defaults to `"md"` (`32rem`). */
    size?: DialogSize;
    /**
     * Mobile (`< sm`) presentation:
     * - `"sheet"` (default): bottom-docked modal sheet with interactive swipe-to-dismiss grabber.
     * - `"center"`: traditional centered popup — reserved for destructive confirmations and critical alerts.
     */
    mobileStyle?: "sheet" | "center";
    /** Hide the default top mobile grabber bar (useful for custom full-bleed `p-0` layouts that render `<DialogSheetGrabber />` themselves). */
    hideGrabber?: boolean;
  }
>(
  (
    {
      className,
      children,
      hideCloseButton = false,
      size = "md",
      mobileStyle = "sheet",
      hideGrabber = false,
      dir,
      style,
      ...props
    },
    ref,
  ) => {
    const i18n = useI18nOptional();
    const isSheet = mobileStyle === "sheet";
    const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
    const dragStartRef = React.useRef<{ y: number; time: number; pointerId: number } | null>(null);
    const [dragY, setDragY] = React.useState(0);
    const [isDragging, setIsDragging] = React.useState(false);

    const handlePointerDown = React.useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isSheet) return;
        if (typeof window !== "undefined" && window.innerWidth >= 640) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture is unavailable on synthetic events
        }
        dragStartRef.current = { y: e.clientY, time: performance.now(), pointerId: e.pointerId };
        setIsDragging(true);
      },
      [isSheet],
    );

    const handlePointerMove = React.useCallback((e: React.PointerEvent<HTMLDivElement>) => {
      const start = dragStartRef.current;
      if (!start || start.pointerId !== e.pointerId) return;
      const delta = Math.max(0, e.clientY - start.y);
      setDragY(delta);
    }, []);

    const finishDrag = React.useCallback((e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
      const start = dragStartRef.current;
      if (!start || start.pointerId !== e.pointerId) return;
      dragStartRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }

      const delta = Math.max(0, e.clientY - start.y);
      const elapsed = Math.max(1, performance.now() - start.time);
      const velocity = delta / elapsed; // px per ms

      setIsDragging(false);
      if (!cancelled && (delta > 88 || (delta > 32 && velocity > 0.45))) {
        setDragY(0);
        closeBtnRef.current?.click();
      } else {
        setDragY(0);
      }
    }, []);

    const dragContext = React.useMemo<DialogSheetDragContextValue>(
      () => ({
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: (e) => finishDrag(e, false),
        onPointerCancel: (e) => finishDrag(e, true),
      }),
      [handlePointerDown, handlePointerMove, finishDrag],
    );

    const mergedStyle: React.CSSProperties | undefined =
      isSheet && (isDragging || dragY > 0)
        ? {
            ...style,
            transform: `translateY(${dragY}px)`,
            transition: isDragging ? "none" : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
          }
        : style;

    return (
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={ref}
          dir={dir ?? i18n?.dir}
          style={mergedStyle}
          className={cn(
            "fixed z-50 grid border border-border-subtle bg-card shadow-shell duration-200 focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            isSheet
              ? [
                  // Mobile (< sm): Bottom Sheet
                  "inset-x-0 bottom-0 top-auto w-full max-h-[92dvh] overflow-y-auto gap-4 rounded-t-3xl rounded-b-none border-b-0 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
                  // Desktop (sm+): Traditional Centered Popup
                  "sm:inset-x-auto sm:bottom-auto sm:left-[50%] sm:top-[50%] sm:w-[calc(100vw-2rem)] sm:max-h-[90dvh] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-card sm:border sm:p-6 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95",
                  DIALOG_SIZE_SHEET_CLASSES[size],
                ]
              : [
                  // Centered Popup on all viewports (ConfirmDialog & critical alerts)
                  "left-[50%] top-[50%] w-[calc(100vw-2rem)] max-h-[90dvh] overflow-y-auto translate-x-[-50%] translate-y-[-50%] gap-4 rounded-card p-5 sm:p-6 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]",
                  DIALOG_SIZE_CENTER_CLASSES[size],
                ],
            className,
          )}
          {...props}
        >
          {/* Hidden Radix Close trigger so swipe-to-dismiss cleanly calls onOpenChange(false) */}
          <DialogPrimitive.Close ref={closeBtnRef} className="hidden" aria-hidden="true" tabIndex={-1} />

          <DialogSheetDragContext.Provider value={isSheet ? dragContext : null}>
            {isSheet && !hideGrabber && <DialogSheetGrabber />}
            {children}
          </DialogSheetDragContext.Provider>

          {!hideCloseButton && (
            <DialogPrimitive.Close className="absolute end-3.5 top-3.5 grid h-9 w-9 sm:h-8 sm:w-8 place-items-center rounded-full text-slate-700 ring-offset-background transition-all hover:bg-slate-100 hover:text-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:pointer-events-none">
              <X className="h-4 w-4 stroke-[2.2]" />
              <span className="sr-only">{i18n?.t("close") ?? "Close"}</span>
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    );
  },
);
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 text-start", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogSheetGrabber,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
