"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  FileText,
  Smartphone,
  Upload,
  ArrowRight,
  CheckCircle2,
  Menu,
  X,
  Zap,
  Lock,
  BarChart3,
  ClipboardCheck,
  ChevronDown,
} from "lucide-react";
import { VideoBackground } from "@/components/background/VideoBackground";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/FadeIn";
import { ScrollToTop } from "@/components/ui/ScrollToTop";
import { motion } from "motion/react";

/* ── Nav ───────────────────────────────────────────────────────────────── */
const navLinks = [
  { href: "#capabilities", label: "Capabilities" },
  { href: "#workflow", label: "Workflow" },
  { href: "#security", label: "Security" },
];

/* ── Capabilities ───────────────────────────────────────────────────────── */
const capabilities = [
  {
    icon: FileText,
    title: "Monthly Report Generation",
    description:
      "Prepare structured monthly reports from an official template. Validate completeness before generating DOCX and PDF outputs.",
    gradient: "from-blue-500 to-blue-700",
    glow: "group-hover:shadow-blue-200",
  },
  {
    icon: Smartphone,
    title: "Device Management",
    description:
      "Maintain master device records with identifiers, subscriptions, and grouping. Track inspection results and maintenance history per period.",
    gradient: "from-violet-500 to-violet-700",
    glow: "group-hover:shadow-violet-200",
  },
  {
    icon: Upload,
    title: "Import & Data Review",
    description:
      "Bulk-import device data from CSV or Excel. Preview changes, detect duplicates, and resolve conflicts before committing to the database.",
    gradient: "from-emerald-500 to-emerald-700",
    glow: "group-hover:shadow-emerald-200",
  },
  {
    icon: ClipboardCheck,
    title: "Evidence & Compliance",
    description:
      "Attach photos, scanned permits, and supporting documents to each report. Maintain a complete record of all changes and generations.",
    gradient: "from-amber-500 to-amber-700",
    glow: "group-hover:shadow-amber-200",
  },
];

/* ── Workflow steps ─────────────────────────────────────────────────────── */
const workflowSteps = [
  {
    step: "1",
    icon: BarChart3,
    title: "Create a Report Period",
    description:
      "Define the reporting period and select the target area. The system snapshots current device data for reproducibility.",
    color: "bg-blue-600",
    ring: "ring-blue-200",
  },
  {
    step: "2",
    icon: ClipboardCheck,
    title: "Enter Monthly Data",
    description:
      "Record inspections, measurements, and maintenance activities. Attach evidence photos and permit documents as required.",
    color: "bg-violet-600",
    ring: "ring-violet-200",
  },
  {
    step: "3",
    icon: Zap,
    title: "Validate & Generate",
    description:
      "Run pre-generation checks to ensure completeness. Generate the official DOCX report and convert to PDF when ready.",
    color: "bg-emerald-600",
    ring: "ring-emerald-200",
  },
];

/* ── Security features ──────────────────────────────────────────────────── */
const secFeatures = [
  { icon: Lock, label: "Role-Based Authentication", desc: "Access controlled through secure login with active session protections." },
  { icon: ShieldCheck, label: "Area Access Boundary", desc: "Granular regional partitioning protecting data integrity." },
  { icon: FileText, label: "Full Audit Trail", desc: "Comprehensive logging on all modifications and report exports." },
  { icon: Zap, label: "Server-Side Verification", desc: "Rigorous schema validation and template fidelity checks." },
];

/* ── Animated counter ───────────────────────────────────────────────────── */
function AnimatedNumber({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [current, setCurrent] = useState(target);
  const ref = useRef<HTMLSpanElement>(null);
  const hasRun = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      setCurrent(target);
      return;
    }
    const el = ref.current;
    if (!el || hasRun.current) return;
    setCurrent(0);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || hasRun.current) return;
        hasRun.current = true;
        const duration = 1200;
        const start = performance.now();
        function tick(now: number) {
          const p = Math.min((now - start) / duration, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          setCurrent(Math.round(ease * target));
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target]);

  return (
    <span ref={ref}>
      {current}
      {suffix}
    </span>
  );
}

/* ── Dashboard Mockup ───────────────────────────────────────────────────── */
function DashboardMockup() {
  return (
    <div className="mx-auto mt-16 max-w-4xl sm:mt-20" aria-hidden="true">
      {/* Browser chrome */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_32px_64px_-12px_rgb(15_23_42/0.2),0_0_0_1px_rgb(15_23_42/0.05)]">
        {/* Title bar */}
        <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/90 px-4 py-3 rounded-t-2xl sm:px-5">
          <div className="flex gap-1.5">
            <div className="h-3 w-3 rounded-full bg-red-400" />
            <div className="h-3 w-3 rounded-full bg-amber-400" />
            <div className="h-3 w-3 rounded-full bg-emerald-400" />
          </div>
          <div className="mx-auto flex items-center gap-2 rounded-full bg-white border border-slate-200/80 px-4 py-1 text-xs font-mono text-slate-500 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            r-mars.pgncom.internal / dashboard
          </div>
          <div className="hidden items-center gap-1.5 sm:flex">
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              System Online
            </span>
          </div>
        </div>

        {/* App layout */}
        <div className="flex overflow-hidden rounded-b-2xl">
          {/* Mini Sidebar */}
          <div className="hidden w-44 shrink-0 border-r border-slate-100 bg-slate-50/50 p-3 sm:block">
            <div className="mb-4 flex items-center gap-2 px-2 py-1.5">
              <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs shadow-xs">
                R
              </div>
              <span className="font-bold text-xs text-slate-800 tracking-tight">R-MARS UI</span>
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-2 font-semibold text-blue-700 shadow-xs">
                <span className="flex items-center gap-2">
                  <BarChart3 size={14} className="text-blue-600" />
                  Dashboard
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              </div>
              <div className="flex items-center justify-between rounded-lg px-2.5 py-2 font-medium text-slate-600 hover:bg-slate-100/60">
                <span className="flex items-center gap-2">
                  <FileText size={14} className="text-slate-400" />
                  Laporan
                </span>
                <span className="rounded-full bg-slate-200/70 px-1.5 py-0.2 text-[10px] text-slate-600 font-mono">12</span>
              </div>
              <div className="flex items-center justify-between rounded-lg px-2.5 py-2 font-medium text-slate-600 hover:bg-slate-100/60">
                <span className="flex items-center gap-2">
                  <Smartphone size={14} className="text-slate-400" />
                  Perangkat
                </span>
                <span className="rounded-full bg-slate-200/70 px-1.5 py-0.2 text-[10px] text-slate-600 font-mono">75</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-600 hover:bg-slate-100/60">
                <Upload size={14} className="text-slate-400" />
                Import Excel
              </div>
              <div className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-600 hover:bg-slate-100/60">
                <ShieldCheck size={14} className="text-slate-400" />
                Audit Trail
              </div>
            </div>

            <div className="mt-8 border-t border-slate-200/60 pt-3 px-2">
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Area Aktif</div>
              <div className="mt-1 text-xs font-medium text-slate-700">Region I · Lampung</div>
            </div>
          </div>

          {/* Main workspace */}
          <div className="flex-1 bg-white p-4 sm:p-5">
            {/* Top workspace bar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-bold text-slate-900">Monthly Operations Overview</div>
                <div className="text-[11px] text-slate-400">Periode Berjalan: 21 Agu 2026 – 20 Sep 2026</div>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 border border-blue-100">
                <CheckCircle2 size={13} className="text-blue-600" />
                Template V2.0 Ready
              </div>
            </div>

            {/* KPI 4 Cards */}
            <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-2.5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Total Perangkat</div>
                <div className="mt-0.5 text-xl font-extrabold text-slate-900">75 Unit</div>
                <div className="mt-0.5 text-[10px] font-medium text-emerald-600 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  100% Terdaftar
                </div>
              </div>
              <div className="rounded-xl border border-amber-200/70 bg-amber-50/30 p-2.5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-amber-700">Status Draft</div>
                <div className="mt-0.5 text-xl font-extrabold text-slate-900">3 Laporan</div>
                <div className="mt-0.5 text-[10px] text-amber-600">Dalam Pengerjaan</div>
              </div>
              <div className="rounded-xl border border-blue-200/70 bg-blue-50/30 p-2.5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-blue-700">Review & Audit</div>
                <div className="mt-0.5 text-xl font-extrabold text-slate-900">2 Laporan</div>
                <div className="mt-0.5 text-[10px] text-blue-600">Verifikasi Tim</div>
              </div>
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/30 p-2.5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-emerald-700">Siap Download</div>
                <div className="mt-0.5 text-xl font-extrabold text-slate-900">7 DOCX</div>
                <div className="mt-0.5 text-[10px] font-medium text-emerald-600">Validasi Lulus ✓</div>
              </div>
            </div>

            {/* Content preview split */}
            <div className="grid gap-3 sm:grid-cols-2">
              {/* Left card: Fleet Status */}
              <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span className="flex items-center gap-1.5">
                    <Smartphone size={13} className="text-blue-600" />
                    Monitoring Radio POC
                  </span>
                  <span className="text-[10px] text-slate-400">Area Lampung</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  {[
                    { alias: "(REG 1) LAMP_OMM", type: "PNC460 UL", status: "Baik", ok: true },
                    { alias: "(REG 1) LAMP_SECURITY-1", type: "PNC460 UL", status: "Baik", ok: true },
                    { alias: "(REG 1) LAMP_SECURITY-2", type: "VM580D", status: "Baik", ok: true },
                    { alias: "(REG 1) LAMP_MAINTENANCE", type: "PNC360s", status: "Perbaikan", ok: false },
                  ].map((row, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50/70 px-2.5 py-1.5 border border-slate-100">
                      <div>
                        <div className="font-semibold text-slate-800 text-[11px]">{row.alias}</div>
                        <div className="text-[10px] text-slate-400">{row.type}</div>
                      </div>
                      <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${row.ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
                        {row.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right card: Section Validation Status */}
              <div className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span className="flex items-center gap-1.5">
                    <ClipboardCheck size={13} className="text-emerald-600" />
                    Kelengkapan Laporan (2.1–2.7)
                  </span>
                  <span className="text-[10px] text-emerald-600 font-medium">96% Siap</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  {[
                    { sec: "2.1 Ringkasan Device", badge: "READY", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                    { sec: "2.2 Operational Hours", badge: "READY", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                    { sec: "2.4 Kondisi Hardware", badge: "READY", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                    { sec: "2.7 Dokumentasi Bukti", badge: "READY", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50/70 px-2.5 py-1.5 border border-slate-100">
                      <span className="text-[11px] text-slate-700 font-medium">{item.sec}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${item.color}`}>
                        {item.badge} ✓
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Main ───────────────────────────────────────────────────────────────── */
export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 20);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeMenu();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen, closeMenu]);

  return (
    <div className="min-h-screen bg-[var(--color-canvas)]">
      {/* ── Sticky Header ── */}
      <div className="sticky top-0 z-50 px-4 pt-3 sm:px-6 sm:pt-4">
        <header
          className={`mx-auto max-w-5xl rounded-2xl border transition-all duration-300 ${
            scrolled
              ? "border-slate-200/90 bg-white/90 shadow-[0_12px_36px_-6px_rgb(15_23_42/0.14)] backdrop-blur-xl"
              : "border-slate-200/70 bg-white/80 shadow-[0_4px_20px_-4px_rgb(15_23_42/0.06)] backdrop-blur-md"
          }`}
        >
          <div className="flex h-16 items-center justify-between px-6 sm:px-8">
            {/* Logo */}
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.location.href = "/";
              }}
              aria-label="PGNCOM — kembali ke beranda"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <img src="/pgncom_logo.png" alt="PGNCOM" className="h-9 w-auto" />
              <div className="hidden items-baseline gap-1.5 sm:flex">
                <span className="font-bold tracking-tight text-slate-900">R-MARS</span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold tracking-widest text-slate-500">
                  v2.0
                </span>
              </div>
            </a>

            {/* Desktop nav */}
            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            {/* CTA + mobile toggle */}
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="hidden md:inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                Sign In <ArrowRight size={14} />
              </Link>
              <button
                className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:hidden"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav"
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
              >
                {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Mobile menu */}
          {menuOpen && (
            <nav
              id="mobile-nav"
              className="border-t border-slate-100 px-4 pb-4 pt-2 md:hidden"
              aria-label="Mobile"
            >
              <div className="flex flex-col gap-1">
                {navLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={closeMenu}
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                  >
                    {link.label}
                  </a>
                ))}
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="mt-2 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  Sign In <ArrowRight size={14} />
                </Link>
              </div>
            </nav>
          )}
        </header>
      </div>

      {/* ── Hero ── */}
      <section className="relative -mt-20 w-full overflow-hidden px-4 pt-36 pb-20 sm:px-6 sm:pt-44 sm:pb-24 lg:pt-52 lg:pb-28">
        <VideoBackground src="/network-bg.mp4" overlayOpacity={0.6} overlayColor="rgb(248 250 252)" />

        {/* Decorative radial glow */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <div className="h-[600px] w-[800px] rounded-full bg-blue-500/5 blur-[120px]" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-sm"
            >
              <span className="flex h-1.5 w-1.5 rounded-full bg-blue-500" />
              PGNCom Regional I · Area Lampung
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl"
            >
              Reporting workflows,{" "}
              <span className="bg-gradient-to-r from-blue-600 to-blue-500 bg-clip-text text-transparent">
                organized.
              </span>
            </motion.h1>

            {/* Subheading */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl"
            >
              R-MARS helps authorized teams organize reporting workflows, prepare monthly reports,
              and manage report-related documents in one structured workspace.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.34, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
            >
              <Link
                href="/login"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 px-7 text-sm font-semibold text-white shadow-[0_4px_16px_rgb(37_99_235/0.3)] transition-all hover:from-blue-700 hover:to-blue-800 hover:shadow-[0_6px_20px_rgb(37_99_235/0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                Get Started <ArrowRight size={16} />
              </Link>
              <a
                href="#capabilities"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                Learn More <ChevronDown size={15} className="text-slate-400" />
              </a>
            </motion.div>

            {/* Trust badges */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
            >
              {["Area-based access control", "Official DOCX template output", "Full audit trail"].map(
                (text) => (
                  <span key={text} className="inline-flex items-center gap-1.5 text-sm text-slate-500">
                    <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                    {text}
                  </span>
                ),
              )}
            </motion.div>
          </div>

          {/* Dashboard mockup */}
          <FadeIn delay={0.5} direction="up" duration={0.9}>
            <DashboardMockup />
          </FadeIn>
        </div>
      </section>

      {/* ── Stats strip ── */}
      <section className="border-y border-slate-200/80 bg-white px-4 py-10 sm:px-6">
        <FadeIn>
          <div className="mx-auto grid max-w-4xl grid-cols-3 gap-6 text-center">
            {[
              { val: 75, suffix: "+", label: "Registered POC Devices" },
              { val: 100, suffix: "%", label: "Template Visual Fidelity" },
              { val: 3, suffix: " Steps", label: "Report Delivery Pipeline" },
            ].map((s) => (
              <div key={s.label}>
                <div className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                  <AnimatedNumber target={s.val} suffix={s.suffix} />
                </div>
                <div className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">{s.label}</div>
              </div>
            ))}
          </div>
        </FadeIn>
      </section>

      {/* ── Capabilities ── */}
      <section id="capabilities" className="scroll-mt-20 bg-slate-50/50 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm">
              <Zap size={12} className="text-blue-500" /> Core Capabilities
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Built for structured reporting
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              Everything your team needs to manage monthly reporting cycles in one place.
            </p>
          </FadeIn>

          <StaggerContainer className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" staggerDelay={0.1}>
            {capabilities.map((cap) => (
              <StaggerItem
                key={cap.title}
                className={`group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_-8px_rgb(15_23_42/0.12)] ${cap.glow}`}
              >
                {/* Background glow on hover */}
                <div
                  className={`pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-br ${cap.gradient} opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-5`}
                />

                <div
                  className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${cap.gradient} shadow-sm`}
                >
                  <cap.icon size={20} className="text-white" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">{cap.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{cap.description}</p>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ── Workflow ── */}
      <section id="workflow" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm">
              <BarChart3 size={12} className="text-violet-500" /> Operational Workflow
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              How it works
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              A clear process from period setup to final report delivery.
            </p>
          </FadeIn>

          <StaggerContainer className="mt-14 grid gap-6 lg:grid-cols-3" staggerDelay={0.15}>
            {workflowSteps.map((item, idx) => (
              <StaggerItem key={item.step} className="relative">
                {/* Connector line */}
                {idx < workflowSteps.length - 1 && (
                  <div
                    className="absolute top-7 left-[calc(50%+2.5rem)] hidden h-px w-[calc(100%-5rem)] bg-gradient-to-r from-slate-300 to-slate-100 lg:block"
                    aria-hidden="true"
                  />
                )}
                <div className="flex flex-col items-center text-center">
                  <div className="relative">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl ${item.color} shadow-lg ring-4 ${item.ring} ring-offset-2`}
                    >
                      <item.icon size={22} className="text-white" />
                    </div>
                    <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-500 shadow-sm">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-500">{item.description}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ── Security ── */}
      <section
        id="security"
        className="scroll-mt-20 border-t border-slate-200/80 bg-gradient-to-br from-slate-900 to-slate-800 px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-6xl">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">
              <ShieldCheck size={12} className="text-blue-400" /> Enterprise Security
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Designed for authorized access
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-400">
              R-MARS is built for internal use by authorized personnel. Access is controlled through secure
              authentication, and all activity is logged for accountability.
            </p>
          </FadeIn>

          <StaggerContainer className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" staggerDelay={0.1}>
            {secFeatures.map((f) => (
              <StaggerItem key={f.label}>
                <div className="group rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm transition-all duration-200 hover:border-white/20 hover:bg-white/10">
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20">
                    <f.icon size={18} className="text-blue-400" />
                  </div>
                  <h3 className="text-sm font-bold text-white">{f.label}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{f.desc}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="bg-white px-4 py-20 sm:px-6 lg:px-8">
        <FadeIn className="mx-auto max-w-2xl text-center">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-200 mb-6">
            <Zap size={28} className="text-white" />
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Ready to get started?
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            Sign in to access your workspace and begin preparing reports.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/login"
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 px-8 text-base font-semibold text-white shadow-[0_4px_16px_rgb(37_99_235/0.3)] transition-all hover:from-blue-700 hover:to-blue-800 hover:shadow-[0_6px_24px_rgb(37_99_235/0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              Sign In <ArrowRight size={18} />
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-200/80 bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <Link href="/" className="transition-opacity hover:opacity-80">
              <img src="/pgncom_logo.png" alt="PGNCOM" className="h-7 w-auto opacity-80" />
            </Link>
            <span className="text-xs font-semibold text-slate-400">R-MARS v2.0</span>
          </div>
          <p className="text-xs text-slate-400">
            Regional Maintenance &amp; Automated Reporting System · Internal Use Only
          </p>
        </div>
      </footer>

      <ScrollToTop />
    </div>
  );
}
