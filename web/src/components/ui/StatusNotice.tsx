import { cn } from "@/lib/utils";

/** Non-error feedback banner (e.g. resolution results). role="status" for AT. */
export function StatusNotice({
  message,
  className,
}: {
  message: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn("rounded-md border border-slate-200 bg-slate-50 p-2 text-sm text-slate-700", className)}
    >
      {message}
    </div>
  );
}
