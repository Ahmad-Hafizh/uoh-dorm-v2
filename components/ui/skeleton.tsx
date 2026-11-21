import { cn } from "@/lib/utils";

/** Shimmering placeholder block (light band sweeps across while content loads). */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        "rounded-md bg-slate-200/80 bg-[linear-gradient(90deg,transparent_0%,rgb(255_255_255/0.65)_50%,transparent_100%)] bg-size-[50%_100%] bg-no-repeat animate-shimmer motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
