import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Loading state for a whole page: the real page title stays, every other block
 * (actions, filters, cards, tables) is a shimmering placeholder of the same shape.
 */
const MAX_WIDTH_CLASSES = {
  default: "max-w-[1200px]",
  wide: "max-w-[1400px]",
  narrow: "max-w-3xl",
} as const;

export function PageSkeleton({
  title,
  actions = 0,
  label,
  maxWidth = "default",
  className,
  children,
}: {
  title: React.ReactNode;
  /** Number of header action buttons to show as placeholders. */
  actions?: number;
  /** Accessible loading label, e.g. t("loading"). */
  label: string;
  /** Container max-width preset matching DESIGN.md Section 3.2. */
  maxWidth?: keyof typeof MAX_WIDTH_CLASSES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn("mx-auto space-y-5", MAX_WIDTH_CLASSES[maxWidth], className)}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-testid="page-skeleton"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <Skeleton className="mt-1.5 h-3.5 w-28" />
        </div>
        {actions > 0 && (
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: actions }).map((_, i) => (
              <ButtonBlock key={i} />
            ))}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

/** A card-sized block matching v2 Card surfaces (rounded-[20px] + subtle border + shadow-card). */
export function CardBlock({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn(
        "h-32 rounded-[20px] border border-border-subtle shadow-card",
        className,
      )}
    />
  );
}

/** A pill button-sized block. */
export function ButtonBlock({ className }: { className?: string }) {
  return <Skeleton className={cn("h-10 sm:h-9 w-32 rounded-full", className)} />;
}

/** An input / select / tab-bar sized block. */
export function FieldBlock({ className }: { className?: string }) {
  return <Skeleton className={cn("h-10 sm:h-9 w-full rounded-lg", className)} />;
}

/** `count` card blocks. */
export function CardBlocks({ count, className }: { count: number; className?: string }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <CardBlock key={i} className={className} />
      ))}
    </>
  );
}
