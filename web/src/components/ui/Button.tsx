import { cn } from "@/lib/utils";
import * as React from "react";
export function Button({ className, variant="default", size="default", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default"|"outline"|"ghost"; size?: "default"|"sm"|"icon" }) {
  const base="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:pointer-events-none disabled:opacity-50";
  const variants={ default:"bg-emerald-600 text-white hover:bg-emerald-700", outline:"border bg-white hover:bg-slate-50 text-slate-700", ghost:"hover:bg-slate-100 text-slate-700" } as const;
  const sizes={ default:"h-9 px-4 py-2", sm:"h-8 px-3 text-xs", icon:"h-9 w-9" } as const;
  return <button className={cn(base, variants[variant], sizes[size], className)} {...props} />;
}
