"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutDashboard, FileText, Smartphone, Upload, AlertTriangle, Files, Settings, Menu, X, ScrollText, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { authApi } from "@/lib/api/auth";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/devices", label: "Devices", icon: Smartphone },
  { href: "/imports", label: "Imports", icon: Upload },
  { href: "/conflicts", label: "Conflicts", icon: AlertTriangle },
  { href: "/audit", label: "Audit Trail", icon: ScrollText },
  { href: "/files", label: "Generated Files", icon: Files },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isLogin = pathname === "/login";
  const isLanding = pathname === "/";

  const closeMenu = useCallback(() => {
    setOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch {}
    router.push("/login");
  }

  // Track viewport to know if sidebar is in mobile mode
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    setIsMobile(mq.matches);
    function handler(e: MediaQueryListEvent) { setIsMobile(e.matches); }
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => { setOpen(false); }, [pathname]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeMenu();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, closeMenu]);

  if (isLogin || isLanding) {
    return (
      <div className="min-h-screen">
        <main>{children}</main>
      </div>
    );
  }

  // On mobile when closed, sidebar should be inert to prevent focus into hidden content
  const sidebarInert = isMobile && !open;

  return (
    <div className="min-h-screen bg-[var(--color-canvas)]">
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            ref={menuButtonRef}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="app-sidebar"
            onClick={() => setOpen((v) => !v)}
            className="rounded-md p-2 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] lg:hidden"
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
          <Link href="/dashboard" className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)]">
            <img src="/pgncom_logo.png" alt="PGNCOM" className="h-8 w-auto" />
            <span className="font-semibold tracking-tight text-slate-900">R-MARS</span>
          </Link>
          <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-500 sm:inline">
            Region I &middot; Lampung
          </span>
        </div>
        <button
          onClick={handleLogout}
          title="Sign out"
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <LogOut size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </header>

      <div className="flex">
        {/* Mobile backdrop — always rendered, opacity transition */}
        <div
          aria-hidden="true"
          onClick={closeMenu}
          className={cn(
            "fixed inset-0 top-14 z-30 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-200 ease-[var(--ease-standard)] lg:hidden",
            open ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />

        <aside
          id="app-sidebar"
          {...(sidebarInert ? { inert: true } : {})}
          className={cn(
            "fixed top-14 bottom-0 left-0 z-30 w-60 shrink-0 border-r border-slate-200 bg-white transition-transform duration-200 ease-[var(--ease-standard)] lg:static lg:block lg:translate-x-0",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <nav className="space-y-0.5 p-3" aria-label="Primary">
            {nav.map((n) => {
              const active = pathname === n.href || pathname.startsWith(n.href + "/");
              const Icon = n.icon;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-150",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-1",
                    active
                      ? "bg-[var(--color-primary-50)] font-medium text-[var(--color-primary-700)] shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                  )}
                >
                  {active && (
                    <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[var(--color-primary-600)]" />
                  )}
                  <Icon size={18} className={cn(active ? "text-[var(--color-primary-600)]" : "text-slate-400")} aria-hidden="true" />
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto border-t border-slate-100 p-3">
            <div className="rounded-lg bg-slate-50 px-3 py-2.5">
              <div className="text-xs font-medium text-slate-700">R-MARS v2.0</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Regional Maintenance System</div>
            </div>
          </div>
        </aside>

        <main className="rp-animate-in min-w-0 flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
