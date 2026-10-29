"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  FileText,
  Smartphone,
  Upload,
  ArrowRight,
  CheckCircle2,
  Menu,
  X,
} from "lucide-react";
import { VideoBackground } from "@/components/background/VideoBackground";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/FadeIn";
import { ScrollToTop } from "@/components/ui/ScrollToTop";
import { motion } from "motion/react";

const navLinks = [
  { href: "#capabilities", label: "Capabilities" },
  { href: "#workflow", label: "Workflow" },
  { href: "#security", label: "Security" },
];

const capabilities = [
  {
    icon: FileText,
    title: "Monthly Report Generation",
    description:
      "Prepare structured monthly reports from an official template. Validate completeness before generating DOCX and PDF outputs.",
  },
  {
    icon: Smartphone,
    title: "Device Management",
    description:
      "Maintain master device records with identifiers, subscriptions, and grouping. Track inspection results and maintenance history per period.",
  },
  {
    icon: Upload,
    title: "Import & Data Review",
    description:
      "Bulk-import device data from CSV or Excel. Preview changes, detect duplicates, and resolve conflicts before committing to the database.",
  },
  {
    icon: CheckCircle2,
    title: "Evidence & Compliance",
    description:
      "Attach photos, scanned permits, and supporting documents to each report. Maintain a complete record of all changes and generations.",
  },
];

const workflowSteps = [
  {
    step: "1",
    title: "Create a Report Period",
    description:
      "Define the reporting period and select the target area. The system snapshots current device data for reproducibility.",
  },
  {
    step: "2",
    title: "Enter Monthly Data",
    description:
      "Record inspections, measurements, and maintenance activities. Attach evidence photos and permit documents as required.",
  },
  {
    step: "3",
    title: "Validate & Generate",
    description:
      "Run pre-generation checks to ensure completeness. Generate the official DOCX report and convert to PDF when ready.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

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
      {/* Header */}
      <div className="sticky top-0 z-50">
        <header className="mx-auto max-w-4xl rounded-b-xl border border-t-0 border-[var(--color-border)] bg-white/95 shadow-sm backdrop-blur-sm">
          <div className="flex h-16 items-center justify-between px-6 sm:px-8 lg:px-10">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); window.location.href = "/"; }}
            aria-label="PGNCOM — kembali ke beranda"
            className="flex cursor-pointer items-center rounded-md transition-all duration-200 hover:scale-105 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-2"
          >
            <img
              src="/pgncom_logo.png"
              alt="PGNCOM"
              className="h-10 w-auto sm:h-11"
            />
          </a>

          <nav
            className="hidden items-center gap-8 md:flex"
            aria-label="Primary"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-[var(--color-ink-secondary)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-primary-600)]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/login"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-[var(--color-primary-600)] px-4 text-sm font-medium text-white shadow-sm transition-all duration-[var(--duration-fast)] hover:bg-[var(--color-primary-700)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-2"
            >
              Sign In
            </Link>
          </div>

          <button
            className="rounded-lg p-2 text-[var(--color-ink-secondary)] transition-colors duration-[var(--duration-fast)] hover:bg-slate-100 hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] md:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? (
              <X size={20} aria-hidden="true" />
            ) : (
              <Menu size={20} aria-hidden="true" />
            )}
          </button>
          </div>

          {menuOpen && (
            <nav
              id="mobile-nav"
              className="border-t border-[var(--color-border)] bg-white px-4 py-4 md:hidden"
              aria-label="Mobile"
            >
              <div className="flex flex-col gap-1">
                {navLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={closeMenu}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--color-ink-secondary)] transition-colors duration-[var(--duration-fast)] hover:bg-slate-50 hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)]"
                  >
                    {link.label}
                  </a>
                ))}
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="mt-2 inline-flex h-10 items-center justify-center rounded-lg bg-[var(--color-primary-600)] px-4 text-sm font-medium text-white shadow-sm transition-all duration-[var(--duration-fast)] hover:bg-[var(--color-primary-700)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-2"
                >
                  Sign In
                </Link>
              </div>
            </nav>
          )}
        </header>
      </div>

      {/* Hero */}
      <section className="relative -mt-16 overflow-hidden px-4 pt-36 pb-20 sm:px-6 sm:pt-44 sm:pb-28 lg:pt-48 lg:pb-32">
        {/* Video background with light overlay */}
        <VideoBackground
          src="/network-bg.mp4"
          overlayOpacity={0.55}
          overlayColor="rgb(248 250 252)"
        />

        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="text-4xl font-bold tracking-tight text-[var(--color-ink)] sm:text-5xl lg:text-6xl"
            >
              Reporting workflows,{" "}
              <span className="text-[var(--color-primary-600)]">organized.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-[var(--color-ink-secondary)] sm:text-xl"
            >
              R-MARS helps authorized teams organize reporting workflows,
              prepare monthly reports, and manage report-related documents in
              one structured workspace.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
            >
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary-600)] px-6 text-sm font-medium text-white shadow-sm transition-all duration-[var(--duration-fast)] hover:bg-[var(--color-primary-700)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-2"
              >
                Get Started <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a
                href="#capabilities"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-[var(--color-border)] bg-white px-6 text-sm font-medium text-[var(--color-ink-secondary)] shadow-xs transition-all duration-[var(--duration-fast)] hover:border-slate-300 hover:bg-slate-50 hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-2"
              >
                Learn More
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="mt-10 inline-flex flex-wrap items-center justify-center gap-x-8 gap-y-3 rounded-full bg-white/80 px-8 py-3 text-sm text-[var(--color-ink-muted)] shadow-sm backdrop-blur-sm"
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[var(--color-success-500)]" aria-hidden="true" />
                Area-based access control
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[var(--color-success-500)]" aria-hidden="true" />
                Official DOCX template output
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[var(--color-success-500)]" aria-hidden="true" />
                Full audit trail
              </span>
            </motion.div>
          </div>

          {/* Decorative interface mockup */}
          <FadeIn delay={0.5} direction="up" duration={0.8}>
          <div
            className="mx-auto mt-16 max-w-4xl rounded-xl border border-[var(--color-border)] bg-white p-2 shadow-[var(--shadow-raised)] sm:mt-20"
            aria-hidden="true"
          >
            <div className="overflow-hidden rounded-lg border border-slate-100 bg-white">
              {/* Title bar */}
              <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-red-300" />
                  <div className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                  <div className="h-2.5 w-2.5 rounded-full bg-green-300" />
                </div>
                <div className="ml-3 h-5 w-48 rounded bg-slate-200/60" />
                <div className="ml-auto flex gap-2">
                  <div className="h-5 w-5 rounded bg-slate-200/60" />
                  <div className="h-5 w-5 rounded bg-slate-200/60" />
                </div>
              </div>
              {/* Dashboard content */}
              <div className="p-5 sm:p-6">
                {/* Stats row */}
                <div className="mb-6 grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="rounded-lg border border-[var(--color-primary-100)] bg-[var(--color-primary-50)] p-3 sm:p-4">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-primary-600)] sm:text-xs">Total Devices</div>
                    <div className="mt-1 text-xl font-bold text-[var(--color-ink)] sm:text-2xl">75</div>
                    <div className="mt-1 text-[10px] text-[var(--color-success-600)] sm:text-xs">All operational</div>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-white p-3 sm:p-4">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-ink-muted)] sm:text-xs">Reports Generated</div>
                    <div className="mt-1 text-xl font-bold text-[var(--color-ink)] sm:text-2xl">12</div>
                    <div className="mt-1 text-[10px] text-[var(--color-ink-muted)] sm:text-xs">This quarter</div>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-white p-3 sm:p-4">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-ink-muted)] sm:text-xs">Inspections</div>
                    <div className="mt-1 text-xl font-bold text-[var(--color-ink)] sm:text-2xl">98%</div>
                    <div className="mt-1 text-[10px] text-[var(--color-success-600)] sm:text-xs">Completion rate</div>
                  </div>
                </div>
                {/* Device table preview */}
                <div className="rounded-lg border border-slate-100">
                  <div className="grid grid-cols-4 gap-2 border-b border-slate-100 bg-slate-50/80 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] sm:px-4 sm:text-xs">
                    <span>Device</span>
                    <span>Location</span>
                    <span>Status</span>
                    <span className="text-right">Last Check</span>
                  </div>
                  {[
                    { alias: "LAMP_001", loc: "Lampung", status: "OK", date: "20 Sep 2026", ok: true },
                    { alias: "LAMP_002", loc: "Lampung", status: "OK", date: "19 Sep 2026", ok: true },
                    { alias: "LAMP_003", loc: "Lampung", status: "Maintenance", date: "18 Sep 2026", ok: false },
                  ].map((row) => (
                    <div key={row.alias} className="grid grid-cols-4 items-center gap-2 border-b border-slate-50 px-3 py-2.5 text-xs last:border-0 sm:px-4 sm:text-sm">
                      <span className="font-medium text-[var(--color-ink)]">{row.alias}</span>
                      <span className="text-[var(--color-ink-secondary)]">{row.loc}</span>
                      <span>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium sm:text-xs ${row.ok ? "bg-[var(--color-success-50)] text-[var(--color-success-700)]" : "bg-amber-50 text-amber-700"}`}>
                          {row.status}
                        </span>
                      </span>
                      <span className="text-right text-[var(--color-ink-muted)]">{row.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          </FadeIn>
        </div>
      </section>

      {/* Capabilities */}
      <section
        id="capabilities"
        className="border-t border-[var(--color-border)] bg-white px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-6xl">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
              Built for structured reporting
            </h2>
            <p className="mt-4 text-lg text-[var(--color-ink-secondary)]">
              Everything your team needs to manage monthly reporting cycles in
              one place.
            </p>
          </FadeIn>

          <StaggerContainer className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4" staggerDelay={0.1}>
            {capabilities.map((cap) => (
              <StaggerItem
                key={cap.title}
                className="group rounded-xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-card)] transition-all duration-[var(--duration-base)] hover:shadow-[var(--shadow-raised)]"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--color-primary-50)] text-[var(--color-primary-600)] transition-colors duration-[var(--duration-base)] group-hover:bg-[var(--color-primary-600)] group-hover:text-white">
                  <cap.icon size={22} aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-[var(--color-ink)]">
                  {cap.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
                  {cap.description}
                </p>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="scroll-mt-16 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
              How it works
            </h2>
            <p className="mt-4 text-lg text-[var(--color-ink-secondary)]">
              A clear process from period setup to final report delivery.
            </p>
          </FadeIn>

          <StaggerContainer className="mt-16 grid gap-8 lg:grid-cols-3" staggerDelay={0.15}>
            {workflowSteps.map((item, idx) => (
              <StaggerItem key={item.step} className="relative">
                {idx < workflowSteps.length - 1 && (
                  <div
                    className="absolute top-6 left-[calc(50%+2rem)] hidden h-px w-[calc(100%-4rem)] bg-slate-200 lg:block"
                    aria-hidden="true"
                  />
                )}
                <div className="flex flex-col items-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-primary-600)] text-lg font-bold text-white shadow-sm">
                    {item.step}
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-[var(--color-ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--color-ink-secondary)]">
                    {item.description}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* Security */}
      <section
        id="security"
        className="border-t border-[var(--color-border)] bg-slate-50 px-4 py-20 sm:px-6 lg:px-8"
      >
        <FadeIn className="mx-auto max-w-4xl text-center">
          <div className="inline-flex rounded-2xl border border-[var(--color-border)] bg-white px-8 py-10 shadow-[var(--shadow-card)] sm:px-12 sm:py-12">
            <div>
              <ShieldCheck
                size={48}
                className="mx-auto mb-6 text-[var(--color-primary-600)]"
                aria-hidden="true"
              />
              <h2 className="text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
                Designed for authorized access
              </h2>
              <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[var(--color-ink-secondary)]">
                R-MARS is built for internal use by authorized personnel. Access
                is controlled through secure authentication, and all activity is
                logged for accountability.
              </p>
            </div>
          </div>
        </FadeIn>
      </section>

      {/* Final CTA */}
      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <FadeIn className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
            Ready to get started?
          </h2>
          <p className="mt-4 text-lg text-[var(--color-ink-secondary)]">
            Sign in to access your workspace and begin preparing reports.
          </p>
          <div className="mt-8">
            <Link
              href="/login"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary-600)] px-8 text-base font-medium text-white shadow-sm transition-all duration-[var(--duration-fast)] hover:bg-[var(--color-primary-700)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-2"
            >
              Sign In <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] bg-white px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <Link href="/" className="transition-opacity hover:opacity-80">
              <img
                src="/pgncom_logo.png"
                alt="PGNCOM"
                className="h-7 w-auto opacity-90"
              />
            </Link>
          </div>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Regional Maintenance &amp; Automated Reporting System
          </p>
        </div>
      </footer>

      <ScrollToTop />
    </div>
  );
}
