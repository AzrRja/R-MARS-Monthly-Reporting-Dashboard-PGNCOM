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
  ArrowUpRight,
  Files,
  Plus,
  Smartphone,
  Upload,
  TrendingUp,
  Clock,
  FolderOpen,
  Zap,
  Activity,
  FileSpreadsheet,
  Info,
  CalendarDays,
} from "lucide-react";
import { reportsApi } from "@/lib/api/reports";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import type { Report, ReportFile } from "@/lib/api/types";

/* ── KPI stat metadata ──────────────────────────────────────────────────── */
const statMeta = [
  {
    key: "total",
    label: "Total Laporan",
    icon: FileText,
    iconBg: "bg-gradient-to-br from-slate-500 to-slate-700",
    accentBar: "bg-slate-400",
    ringBg: "bg-slate-50",
    hint: "Semua periode",
    borderColor: "border-slate-200",
    textColor: "text-slate-900",
    hintColor: "text-slate-400",
  },
  {
    key: "draft",
    label: "Draft",
    icon: PencilLine,
    iconBg: "bg-gradient-to-br from-amber-400 to-amber-600",
    accentBar: "bg-amber-400",
    ringBg: "bg-amber-50",
    hint: "Sedang dikerjakan",
    borderColor: "border-amber-100",
    textColor: "text-slate-900",
    hintColor: "text-amber-500",
  },
  {
    key: "review",
    label: "Review",
    icon: Eye,
    iconBg: "bg-gradient-to-br from-blue-500 to-blue-700",
    accentBar: "bg-blue-500",
    ringBg: "bg-blue-50",
    hint: "Menunggu review",
    borderColor: "border-blue-100",
    textColor: "text-slate-900",
    hintColor: "text-blue-500",
  },
  {
    key: "generated",
    label: "Generated",
    icon: CheckCircle2,
    iconBg: "bg-gradient-to-br from-emerald-400 to-emerald-600",
    accentBar: "bg-emerald-500",
    ringBg: "bg-emerald-50",
    hint: "DOCX siap unduh",
    borderColor: "border-emerald-100",
    textColor: "text-slate-900",
    hintColor: "text-emerald-500",
  },
] as const;

/* ── Quick action config ─────────────────────────────────────────────────── */
const quickActions = [
  {
    label: "Laporan Baru",
    description: "Buat laporan bulanan baru",
    href: "/reports",
    icon: Plus,
    iconBg: "bg-gradient-to-br from-blue-500 to-blue-700",
    hoverBorder: "hover:border-blue-200",
    hoverBg: "hover:bg-blue-50/40",
    accentColor: "text-blue-600",
  },
  {
    label: "Perangkat",
    description: "Kelola data POC & radio",
    href: "/devices",
    icon: Smartphone,
    iconBg: "bg-gradient-to-br from-slate-500 to-slate-700",
    hoverBorder: "hover:border-slate-200",
    hoverBg: "hover:bg-slate-50/40",
    accentColor: "text-slate-600",
  },
  {
    label: "Import Data",
    description: "Import dari Excel / CSV",
    href: "/imports",
    icon: Upload,
    iconBg: "bg-gradient-to-br from-violet-500 to-violet-700",
    hoverBorder: "hover:border-violet-200",
    hoverBg: "hover:bg-violet-50/40",
    accentColor: "text-violet-600",
  },
  {
    label: "File Laporan",
    description: "Unduh DOCX & PDF",
    href: "/files",
    icon: Files,
    iconBg: "bg-gradient-to-br from-emerald-500 to-emerald-700",
    hoverBorder: "hover:border-emerald-200",
    hoverBg: "hover:bg-emerald-50/40",
    accentColor: "text-emerald-600",
  },
];

/* ── Status display map ──────────────────────────────────────────────────── */
const statusDotColor: Record<string, string> = {
  DRAFT: "bg-amber-400",
  REVIEW: "bg-blue-500",
  GENERATED: "bg-emerald-500",
  ARCHIVED: "bg-slate-400",
};

function formatPeriod(start: string, end: string) {
  const fmt = (d: string) =>
    new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  return `${fmt(start)} – ${fmt(end)}`;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} hari lalu`;
  return `${Math.floor(days / 7)} minggu lalu`;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

function formatDateHeader() {
  return new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* ── KPI Card ───────────────────────────────────────────────────────────── */
function KpiCard({
  meta,
  value,
  total,
  style,
}: {
  meta: (typeof statMeta)[number];
  value: number;
  total: number;
  style?: React.CSSProperties;
}) {
  const Icon = meta.icon;
  const pct = total > 0 && meta.key !== "total" ? Math.round((value / total) * 100) : null;

  return (
    <div
      style={style}
      className={cn(
        "rp-action-card group relative overflow-hidden rounded-2xl border bg-white shadow-[var(--shadow-card)] transition-all duration-200 hover:shadow-md hover:-translate-y-0.5",
        meta.borderColor,
      )}
    >
      {/* Left accent bar */}
      <div className={cn("absolute left-0 inset-y-0 w-1 rounded-l-2xl", meta.accentBar)} />
      {/* Hover tint */}
      <div className={cn("absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100", meta.ringBg)} />

      <div className="relative pl-5 pr-4 py-5 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            {meta.label}
          </p>
          <p className={cn("rp-kpi-num mt-2 text-4xl font-extrabold tabular-nums tracking-tight", meta.textColor)}>
            {value}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5">
            {pct !== null ? (
              <span className={cn("text-[11px] font-semibold", meta.hintColor)}>{pct}%</span>
            ) : null}
            <span className="text-[11px] text-slate-400">{meta.hint}</span>
          </div>
          {/* Mini progress bar for non-total cards */}
          {pct !== null && (
            <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn("h-full rounded-full transition-all duration-700", meta.accentBar)}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-110",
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
  const dot = statusDotColor[report.status] ?? "bg-slate-400";
  return (
    <Link
      href={`/reports/${report.id}`}
      className="group flex items-center gap-3 rounded-xl px-3 py-3 transition-all duration-150 hover:bg-slate-50"
    >
      {/* Status dot accent */}
      <span className={cn("h-2 w-2 shrink-0 rounded-full", dot)} />
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 transition-colors group-hover:bg-blue-100">
        <FileText size={15} className="text-slate-500 group-hover:text-blue-600" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-800">
          {report.area}
          <span className="font-normal text-slate-400"> · {report.region}</span>
        </p>
        <div className="mt-0.5 flex items-center gap-1.5">
          <CalendarDays size={10} className="text-slate-300 shrink-0" />
          <p className="truncate text-xs text-slate-400">
            {formatPeriod(report.periodStart, report.periodEnd)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge status={report.status} />
        <span className="text-[10px] text-slate-400">{timeAgo(report.updatedAt)}</span>
      </div>
      <ArrowRight
        size={14}
        className="shrink-0 text-slate-300 transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-blue-500"
      />
    </Link>
  );
}

/* ── Recent File Row ──────────────────────────────────────────────────── */
function FileRow({ file }: { file: ReportFile }) {
  const fileName = file?.fileName || "";
  const ext = fileName ? fileName.split(".").pop()?.toUpperCase() ?? "FILE" : "FILE";

  const extMeta =
    ext === "DOCX"
      ? {
          bg: "bg-blue-100",
          text: "text-blue-700",
          icon: FileSpreadsheet,
          iconColor: "text-blue-500",
        }
      : ext === "PDF"
        ? {
            bg: "bg-red-100",
            text: "text-red-700",
            icon: FileText,
            iconColor: "text-red-500",
          }
        : {
            bg: "bg-slate-100",
            text: "text-slate-600",
            icon: Files,
            iconColor: "text-slate-400",
          };

  const FileIcon = extMeta.icon;

  const sizeLabel = file?.fileSize
    ? file.fileSize >= 1024 * 1024
      ? `${(file.fileSize / (1024 * 1024)).toFixed(1)} MB`
      : `${(file.fileSize / 1024).toFixed(0)} KB`
    : null;

  return (
    <div className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-slate-50">
      {/* File type icon block */}
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          ext === "DOCX" ? "bg-blue-100" : ext === "PDF" ? "bg-red-100" : "bg-slate-100",
        )}
      >
        <FileIcon size={16} className={extMeta.iconColor} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-700">{fileName || "Untitled"}</p>
        <div className="mt-0.5 flex items-center gap-2">
          <span className={cn("rounded px-1.5 py-px text-[9px] font-bold tracking-wide", extMeta.bg, extMeta.text)}>
            {ext}
          </span>
          {sizeLabel && <span className="text-[11px] text-slate-400">{sizeLabel}</span>}
        </div>
      </div>
      <span className="flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
        <Clock size={10} />
        {file?.createdAt ? timeAgo(file.createdAt) : "Baru"}
      </span>
    </div>
  );
}

/* ── Workflow status steps ───────────────────────────────────────────────── */
const workflowSteps = [
  { step: "1", label: "Buat Laporan", desc: "Tentukan periode & area", color: "bg-blue-500" },
  { step: "2", label: "Isi Data Perangkat", desc: "Sections 2.1 – 2.7", color: "bg-violet-500" },
  { step: "3", label: "Upload Bukti", desc: "Foto & dokumen izin", color: "bg-amber-500" },
  { step: "4", label: "Generate & Unduh", desc: "DOCX → PDF", color: "bg-emerald-500" },
];

/* ── Skeleton dashboard ──────────────────────────────────────────────────── */
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <span className="sr-only">Loading dashboard…</span>
      {/* Header skeleton */}
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      {/* KPI skeleton */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-9 w-12" />
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-1 w-full rounded-full" />
              </div>
              <Skeleton className="h-11 w-11 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
      {/* Quick actions skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      {/* Recent sections */}
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
            <div className="border-b border-slate-100 px-5 py-4">
              <Skeleton className="h-5 w-32" />
            </div>
            <div className="space-y-1 p-3">
              {[0, 1, 2].map((j) => <Skeleton key={j} className="h-14 rounded-xl" />)}
            </div>
          </div>
        ))}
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
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Gagal memuat data: {error}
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
          <div className="flex items-center gap-1.5 mb-1">
            <Activity size={12} className="text-emerald-500" />
            <span className="text-xs font-medium text-slate-400">{formatDateHeader()}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-sm">
              <TrendingUp size={17} className="text-white" />
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                {getGreeting()}, R-MARS
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">PGNCom Regional I · Area Lampung</p>
            </div>
          </div>
        </div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-blue-800 hover:shadow-md hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <Plus size={15} aria-hidden="true" />
          Laporan Baru
        </Link>
      </div>

      {/* ── KPI Cards ── */}
      <div className="rp-stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statMeta.map((s, i) => (
          <KpiCard
            key={s.key}
            meta={s}
            value={counts[s.key]}
            total={counts.total}
            style={{ animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>

      {/* ── Quick Actions ── */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Zap size={13} className="text-slate-400" />
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Aksi Cepat
          </span>
        </div>
        <div className="rp-stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.href}
                href={a.href}
                className={cn(
                  "rp-action-card group relative flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-[var(--shadow-card)] transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
                  a.hoverBorder,
                  a.hoverBg,
                )}
              >
                <div className="flex items-start justify-between">
                  <span
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-110",
                      a.iconBg,
                    )}
                  >
                    <Icon size={18} className="text-white" />
                  </span>
                  <ArrowUpRight
                    size={14}
                    className={cn(
                      "opacity-0 transition-all duration-150 group-hover:opacity-100",
                      a.accentColor,
                    )}
                  />
                </div>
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
        <Card className="rounded-2xl overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50/60">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100">
                <FolderOpen size={14} className="text-blue-600" />
              </span>
              <h2 className="text-sm font-semibold text-slate-900">Laporan Terbaru</h2>
              {recentReports.length > 0 && (
                <span className="rounded-full bg-slate-200 px-2 py-px text-[10px] font-semibold text-slate-600">
                  {recentReports.length}
                </span>
              )}
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-100 hover:text-blue-700"
            >
              Lihat semua <ArrowRight size={11} />
            </Link>
          </CardHeader>
          <CardContent className="p-2">
            {recentReports.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                  <FileText size={22} className="text-slate-300" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-600">Belum ada laporan</p>
                  <p className="mt-0.5 text-xs text-slate-400">Buat laporan bulanan pertama Anda.</p>
                </div>
                <Link
                  href="/reports"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
                >
                  Buat Laporan <ArrowRight size={12} />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentReports.map((r) => (
                  <ReportRow key={r.id} report={r} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Generated Files */}
        <Card className="rounded-2xl overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50/60">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100">
                <Files size={14} className="text-emerald-600" />
              </span>
              <h2 className="text-sm font-semibold text-slate-900">File Terbaru</h2>
              {files.length > 0 && (
                <span className="rounded-full bg-slate-200 px-2 py-px text-[10px] font-semibold text-slate-600">
                  {files.length}
                </span>
              )}
            </div>
            <Link
              href="/files"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-100 hover:text-blue-700"
            >
              Lihat semua <ArrowRight size={11} />
            </Link>
          </CardHeader>
          <CardContent className="p-2">
            {files.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                  <Files size={22} className="text-slate-300" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-600">Belum ada file</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Generate laporan untuk melihat DOCX/PDF di sini.
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {files.map((f) => (
                  <FileRow key={f.id} file={f} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Workflow Guide ── */}
      <Card className="rounded-2xl border-slate-200 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50/60">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100">
              <Info size={14} className="text-violet-600" />
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Panduan Alur Kerja</h2>
          </div>
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {workflowSteps.map((s, i) => (
              <div key={s.step} className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white",
                      s.color,
                    )}
                  >
                    {s.step}
                  </span>
                  {/* connector */}
                  {i < workflowSteps.length - 1 && (
                    <div className="hidden sm:block h-px flex-1 bg-slate-200" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700">{s.label}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
