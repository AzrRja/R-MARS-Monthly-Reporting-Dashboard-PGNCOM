"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  PencilLine,
  Eye,
  CheckCircle2,
  ArrowRight,
  Files,
  Plus,
  Smartphone,
  Upload,
  TrendingUp,
  Clock,
  FolderOpen,
  Zap,
} from "lucide-react";
import { reportsApi } from "@/lib/api/reports";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/utils";
import type { Report, ReportFile } from "@/lib/api/types";

/* ── KPI stat metadata ──────────────────────────────────────────────────── */
const statMeta = [
  {
    key: "total",
    label: "Total Reports",
    icon: FileText,
    iconBg: "bg-gradient-to-br from-slate-500 to-slate-700",
    ringBg: "bg-slate-50",
    hint: "All periods",
    borderColor: "border-slate-200",
    textColor: "text-slate-900",
  },
  {
    key: "draft",
    label: "Draft",
    icon: PencilLine,
    iconBg: "bg-gradient-to-br from-amber-400 to-amber-600",
    ringBg: "bg-amber-50",
    hint: "In progress",
    borderColor: "border-amber-100",
    textColor: "text-slate-900",
  },
  {
    key: "review",
    label: "Review",
    icon: Eye,
    iconBg: "bg-gradient-to-br from-blue-500 to-blue-700",
    ringBg: "bg-blue-50",
    hint: "Awaiting review",
    borderColor: "border-blue-100",
    textColor: "text-slate-900",
  },
  {
    key: "generated",
    label: "Generated",
    icon: CheckCircle2,
    iconBg: "bg-gradient-to-br from-emerald-400 to-emerald-600",
    ringBg: "bg-emerald-50",
    hint: "DOCX ready",
    borderColor: "border-emerald-100",
    textColor: "text-slate-900",
  },
] as const;

/* ── Quick action config ─────────────────────────────────────────────────── */
const quickActions = [
  {
    label: "New Report",
    description: "Create a new monthly report",
    href: "/reports",
    icon: Plus,
    iconBg: "bg-gradient-to-br from-blue-500 to-blue-700",
    ring: "ring-blue-100",
  },
  {
    label: "Devices",
    description: "View & manage POC devices",
    href: "/devices",
    icon: Smartphone,
    iconBg: "bg-gradient-to-br from-slate-500 to-slate-700",
    ring: "ring-slate-100",
  },
  {
    label: "Import Data",
    description: "Import from Excel or CSV",
    href: "/imports",
    icon: Upload,
    iconBg: "bg-gradient-to-br from-violet-500 to-violet-700",
    ring: "ring-violet-100",
  },
  {
    label: "Generated Files",
    description: "DOCX & PDF download",
    href: "/files",
    icon: Files,
    iconBg: "bg-gradient-to-br from-emerald-500 to-emerald-700",
    ring: "ring-emerald-100",
  },
];

/* ── Status display map ──────────────────────────────────────────────────── */
const statusLabel: Record<string, string> = {
  DRAFT: "Draft",
  REVIEW: "Review",
  GENERATED: "Generated",
  ARCHIVED: "Archived",
};

function formatPeriod(start: string, end: string) {
  const fmt = (d: string) =>
    new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  return `${fmt(start)} – ${fmt(end)}`;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/* ── KPI Card ───────────────────────────────────────────────────────────── */
function KpiCard({
  meta,
  value,
  style,
}: {
  meta: (typeof statMeta)[number];
  value: number;
  style?: React.CSSProperties;
}) {
  const Icon = meta.icon;
  return (
    <div
      style={style}
      className={cn(
        "rp-action-card group relative overflow-hidden rounded-xl border bg-white p-5 shadow-[var(--shadow-card)]",
        meta.borderColor,
      )}
    >
      {/* subtle bg tint on hover */}
      <div className={cn("absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100", meta.ringBg)} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-widest text-slate-400">{meta.label}</p>
          <p className={cn("rp-kpi-num mt-2 text-4xl font-extrabold tabular-nums tracking-tight", meta.textColor)}>
            {value}
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-slate-400">{meta.hint}</p>
        </div>
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm",
            meta.iconBg,
          )}
        >
          <Icon size={20} className="text-white" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}

/* ── Recent Report Row ──────────────────────────────────────────────────── */
function ReportRow({ report }: { report: Report }) {
  return (
    <Link
      href={`/reports/${report.id}`}
      className="group flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-150 hover:bg-slate-50"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 transition-colors group-hover:bg-blue-100">
        <FileText size={16} className="text-slate-500 group-hover:text-blue-600" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">
          {report.area} — {report.region}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-400">
          {formatPeriod(report.periodStart, report.periodEnd)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Badge status={report.status} />
        <ArrowRight
          size={14}
          className="text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-500"
        />
      </div>
    </Link>
  );
}

/* ── Recent File Row ──────────────────────────────────────────────────── */
function FileRow({ file }: { file: ReportFile }) {
  const fileName = file?.fileName || "";
  const ext = fileName ? fileName.split(".").pop()?.toUpperCase() ?? "FILE" : "FILE";
  const extColor =
    ext === "DOCX"
      ? "bg-blue-100 text-blue-700"
      : ext === "PDF"
        ? "bg-red-100 text-red-700"
        : "bg-slate-100 text-slate-600";

  return (
    <div className="flex items-center gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-slate-50">
      <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide", extColor)}>
        {ext}
      </span>
      <p className="min-w-0 flex-1 truncate text-sm text-slate-700">{fileName || "Untitled"}</p>
      <div className="flex shrink-0 items-center gap-3 text-xs text-slate-400">
        {file?.fileSize ? <span>{(file.fileSize / 1024).toFixed(0)} KB</span> : null}
        <span className="flex items-center gap-1">
          <Clock size={11} />
          {file?.createdAt ? timeAgo(file.createdAt) : "Recently"}
        </span>
      </div>
    </div>
  );
}

/* ── Skeleton dashboard ──────────────────────────────────────────────────── */
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <span className="sr-only">Loading dashboard…</span>
      <div className="space-y-1">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-9 w-12" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-11 w-11 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
          <div className="border-b border-slate-100 px-5 py-4">
            <Skeleton className="h-5 w-32" />
          </div>
          <div className="space-y-1 p-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
          <div className="border-b border-slate-100 px-5 py-4">
            <Skeleton className="h-5 w-36" />
          </div>
          <div className="space-y-1 p-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Main page ───────────────────────────────────────────────────────────── */
export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    authApi.me().catch((e: any) => {
      if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) router.push("/login");
    });
  }, [router]);

  const [reports, setReports] = useState<Report[]>([]);
  const [files, setFiles] = useState<ReportFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await reportsApi.list();
        setReports(r);
        const all: ReportFile[] = [];
        for (const rep of r.slice(0, 5)) {
          if (rep.reportFiles && Array.isArray(rep.reportFiles) && rep.reportFiles.length > 0) {
            all.push(...rep.reportFiles);
          } else {
            try {
              const f = await reportsApi.files(rep.id);
              all.push(...f);
            } catch {}
          }
        }
        setFiles(
          all
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 5),
        );
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <DashboardSkeleton />;

  if (error)
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="Regional monthly report operations at a glance." />
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Failed to load: {error}
        </div>
      </div>
    );

  const counts: Record<string, number> = {
    total: reports.length,
    draft: reports.filter((r) => r.status === "DRAFT").length,
    generated: reports.filter((r) => r.status === "GENERATED").length,
    review: reports.filter((r) => r.status === "REVIEW").length,
  };

  const recentReports = reports
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  return (
    <div className="rp-animate-in space-y-7">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 shadow-sm">
              <TrendingUp size={16} className="text-white" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          </div>
          <p className="mt-1.5 text-sm text-slate-500">
            Regional monthly report operations · PGNCom Area Lampung
          </p>
        </div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-blue-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <Plus size={15} aria-hidden="true" />
          New Report
        </Link>
      </div>

      {/* ── KPI Cards ── */}
      <div className="rp-stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statMeta.map((s, i) => (
          <KpiCard key={s.key} meta={s} value={counts[s.key]} style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>

      {/* ── Quick Actions ── */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Zap size={14} className="text-slate-400" />
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">Quick Actions</span>
        </div>
        <div className="rp-stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.href}
                href={a.href}
                className="rp-action-card group flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[var(--shadow-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl shadow-sm",
                    a.iconBg,
                  )}
                >
                  <Icon size={18} className="text-white" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{a.label}</p>
                  <p className="mt-0.5 text-xs text-slate-400 leading-snug">{a.description}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* ── Recent Reports + Recent Files (2-col on lg) ── */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recent Reports */}
        <Card className="rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between px-5 py-4">
            <div className="flex items-center gap-2">
              <FolderOpen size={15} className="text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Recent Reports</h2>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
            >
              View all <ArrowRight size={12} />
            </Link>
          </CardHeader>
          <CardContent className="p-2">
            {recentReports.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                  <FileText size={20} className="text-slate-400" />
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-600">No reports yet</p>
                  <p className="mt-0.5 text-xs text-slate-400">Create your first monthly report.</p>
                </div>
                <Link
                  href="/reports"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  Create report <ArrowRight size={12} />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {recentReports.map((r) => (
                  <ReportRow key={r.id} report={r} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Generated Files */}
        <Card className="rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between px-5 py-4">
            <div className="flex items-center gap-2">
              <Files size={15} className="text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Recent Files</h2>
            </div>
            <Link
              href="/files"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
            >
              View all <ArrowRight size={12} />
            </Link>
          </CardHeader>
          <CardContent className="p-2">
            {files.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                  <Files size={20} className="text-slate-400" />
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-600">No generated files</p>
                  <p className="mt-0.5 text-xs text-slate-400">Generate a report to see DOCX/PDF here.</p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {files.map((f) => (
                  <FileRow key={f.id} file={f} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Validation Notice ── */}
      <Card className="rounded-xl border-blue-100 bg-gradient-to-br from-blue-50/60 to-white">
        <CardContent className="flex items-start gap-4 p-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100">
            <CheckCircle2 size={18} className="text-blue-600" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">Report Validation</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Per-report validation is available on the report detail page.
              Sections 2.1, 2.2, 2.4–2.7 are READY/READY_WITH_CAVEATS.
              Section 2.3 is BLOCKED_WITH_RAW (expected).
            </p>
            <Link
              href="/reports"
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Open Reports → Validate <ArrowRight size={11} />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
