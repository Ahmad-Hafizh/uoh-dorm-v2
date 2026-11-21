import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Loading state for a whole page: the real page title stays, every other block
 * (actions, filters, cards, tables) is a shimmering placeholder of the same shape.
 */
export function PageSkeleton({
  title,
  actions = 0,
  label,
  className,
  children,
}: {
  title: React.ReactNode;
  /** Number of header action buttons to show as placeholders. */
  actions?: number;
  /** Accessible loading label, e.g. t("loading"). */
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn("space-y-6", className)}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-testid="page-skeleton"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          <Skeleton className="mt-2 h-4 w-28" />
        </div>
        {actions > 0 && (
          <div className="flex gap-2">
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

/** A card-sized block (matches Card's rounded-xl). */
export function CardBlock({ className }: { className?: string }) {
  return <Skeleton className={cn("rounded-xl h-32", className)} />;
}

/** A button-sized block. */
export function ButtonBlock({ className }: { className?: string }) {
  return <Skeleton className={cn("h-9 w-32", className)} />;
}

/** An input / select / tab-bar sized block. */
export function FieldBlock({ className }: { className?: string }) {
  return <Skeleton className={cn("h-9 w-full", className)} />;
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
