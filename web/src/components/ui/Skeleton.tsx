import { cn } from "@/lib/utils";

/** Skeleton block — rendered only while data is genuinely loading. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rp-skeleton h-4 w-full", className)} aria-hidden="true" {...props} />;
}

/** Placeholder rows for data tables. */
export function SkeletonRows({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-8" />
      ))}
    </div>
  );
}
