import { cn } from "@/lib/utils";
const map: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  GENERATED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REVIEW: "bg-blue-50 text-blue-700 border-blue-200",
  ARCHIVED: "bg-zinc-100 text-zinc-600 border-zinc-200",
  READY: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PASS: "bg-emerald-50 text-emerald-700 border-emerald-200",
  READY_WITH_CAVEATS: "bg-amber-50 text-amber-700 border-amber-200",
  BLOCKED_WITH_RAW: "bg-amber-50 text-amber-700 border-amber-200",
  BLOCKED: "bg-red-50 text-red-700 border-red-200",
  EMPTY: "bg-zinc-50 text-zinc-600 border-zinc-200",
  REFERENCE: "bg-sky-50 text-sky-700 border-sky-200",
  UNRESOLVED: "bg-red-50 text-red-700 border-red-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};
export function Badge({ status, className }: { status: string; className?: string }) {
  const cls = map[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", cls, className)}>{status}</span>;
}
