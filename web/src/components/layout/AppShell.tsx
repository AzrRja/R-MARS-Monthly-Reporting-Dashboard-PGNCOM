"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  Smartphone,
  Upload,
  AlertTriangle,
  Files,
  Settings,
  Menu,
  X,
  ScrollText,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { authApi } from "@/lib/api/auth";

/* ── Navigation groups ───────────────────────────────────────────────────── */
const navGroups = [
  {
    label: null,
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Pelaporan",
    items: [
      { href: "/reports", label: "Laporan Bulanan", icon: FileText },
      { href: "/files", label: "File Dokumen", icon: Files },
    ],
  },
  {
    label: "Master Data",
    items: [
      { href: "/devices", label: "Data Perangkat", icon: Smartphone },
      { href: "/imports", label: "Import Data", icon: Upload },
      { href: "/conflicts", label: "Konflik Data", icon: AlertTriangle },
    ],
  },
  {
    label: "Sistem",
    items: [
      { href: "/audit", label: "Log Audit", icon: ScrollText },
      { href: "/settings", label: "Pengaturan", icon: Settings },
    ],
  },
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

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    setIsMobile(mq.matches);
    function handler(e: MediaQueryListEvent) { setIsMobile(e.matches); }
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);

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

  const sidebarInert = isMobile && !open;

  return (
    <div className="min-h-screen bg-[var(--color-canvas)]">
      {/* ── Top Header ── */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 shadow-[0_1px_0_0_rgb(15_23_42/0.04)] backdrop-blur-md lg:px-6">
        <div className="flex items-center gap-3">
          <button
            ref={menuButtonRef}
            aria-label={open ? "Tutup menu" : "Buka navigasi menu"}
            aria-expanded={open}
            aria-controls="app-sidebar"
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:hidden"
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>

          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <img src="/pgncom_logo.png" alt="PGNCOM" className="h-7 w-auto" />
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold tracking-tight text-slate-900">R-MARS</span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-widest text-slate-400 sm:inline">
                v2.0
              </span>
            </div>
          </Link>

          <span className="hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />
          <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 sm:inline">
            Region I · Lampung
          </span>
        </div>

        <button
          onClick={handleLogout}
          title="Keluar"
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <LogOut size={15} aria-hidden="true" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </header>

      <div className="flex">
        {/* Mobile backdrop */}
        <div
          aria-hidden="true"
          onClick={closeMenu}
          className={cn(
            "fixed inset-0 top-14 z-30 bg-slate-900/30 backdrop-blur-sm transition-opacity duration-200 ease-[var(--ease-standard)] lg:hidden",
            open ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />

        {/* ── Sidebar ── */}
        <aside
          id="app-sidebar"
          {...(sidebarInert ? { inert: true } : {})}
          className={cn(
            "fixed top-14 bottom-0 left-0 z-30 flex w-60 shrink-0 flex-col border-r border-slate-200/80 bg-white transition-transform duration-200 ease-[var(--ease-standard)] lg:static lg:translate-x-0",
            open ? "translate-x-0 shadow-xl" : "-translate-x-full",
          )}
        >
          {/* Nav groups */}
          <nav className="flex-1 overflow-y-auto py-3 px-2.5" aria-label="Primary">
            {navGroups.map((group, gi) => (
              <div key={gi} className={cn(gi > 0 && "mt-5")}>
                {group.label && (
                  <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    {group.label}
                  </div>
                )}
                <div className="space-y-0.5">
                  {group.items.map((n) => {
                    const active =
                      pathname === n.href || pathname.startsWith(n.href + "/");
                    const Icon = n.icon;
                    return (
                      <Link
                        key={n.href}
                        href={n.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1",
                          active
                            ? "bg-blue-50 font-semibold text-blue-700"
                            : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                        )}
                      >
                        {/* Active bar */}
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-blue-600"
                          />
                        )}
                        <Icon
                          size={17}
                          className={cn(
                            "shrink-0 transition-colors",
                            active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600",
                          )}
                          aria-hidden="true"
                        />
                        <span className="flex-1 truncate">{n.label}</span>
                        {active && (
                          <ChevronRight size={13} className="text-blue-400" aria-hidden="true" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Footer */}
          <div className="shrink-0 border-t border-slate-100 p-3">
            <div className="rounded-xl bg-gradient-to-br from-slate-50 to-blue-50/40 px-3 py-2.5">
              <div className="text-xs font-semibold text-slate-700">R-MARS v2.0</div>
              <div className="mt-0.5 text-[11px] text-slate-400">Sistem Pelaporan & Pemeliharaan Regional</div>
            </div>
          </div>
        </aside>

        {/* ── Main content ── */}
        <main className="rp-animate-in min-w-0 flex-1 px-3 py-4 sm:px-4 lg:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
