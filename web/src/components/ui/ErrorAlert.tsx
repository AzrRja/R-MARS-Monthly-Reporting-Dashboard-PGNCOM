import { cn } from "@/lib/utils";

/** Consistent failure banner. Always exposed to assistive tech via role="alert". */
export function ErrorAlert({
  message,
  className,
}: {
  message: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn("rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700", className)}
    >
      {message}
    </div>
  );
}
