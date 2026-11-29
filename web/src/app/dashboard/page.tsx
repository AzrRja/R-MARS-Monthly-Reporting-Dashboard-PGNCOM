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
  Clock,
  FileSpreadsheet,
  ChevronRight,
} from "lucide-react";
import { reportsApi } from "@/lib/api/reports";
import { authApi } from "@/lib/api/auth";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Report, ReportFile } from "@/lib/api/types";

/* ── Helpers ────────────────────────────────────────────────────────────── */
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

function formatDate() {
  return new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* ── Status helpers ─────────────────────────────────────────────────────── */
const statusConfig: Record<string, { dot: string; label: string }> = {
  DRAFT:     { dot: "bg-amber-400",  label: "Draft" },
  REVIEW:    { dot: "bg-blue-500",   label: "Review" },
  GENERATED: { dot: "bg-emerald-500", label: "Selesai" },
  ARCHIVED:  { dot: "bg-slate-300",  label: "Arsip" },
};

/* ── KPI Counts ─────────────────────────────────────────────────────────── */
function KpiRow({ counts }: { counts: Record<string, number> }) {
  const items = [
    { key: "total",     label: "Total Laporan",     icon: FileText,     color: "text-slate-600" },
    { key: "draft",     label: "Draft",              icon: PencilLine,   color: "text-amber-600" },
    { key: "review",    label: "Menunggu Review",    icon: Eye,          color: "text-blue-600" },
    { key: "generated", label: "Selesai",            icon: CheckCircle2, color: "text-emerald-600" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(({ key, label, icon: Icon, color }) => (
        <div
          key={key}
          className="rounded-xl border border-slate-200 bg-white px-4 py-4"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900">
                {counts[key]}
              </p>
            </div>
            <Icon size={18} className={color} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Quick Actions ──────────────────────────────────────────────────────── */
const quickActions = [
  { label: "Laporan Baru",   desc: "Buat laporan bulanan baru",    href: "/reports",  icon: Plus,       color: "text-blue-600" },
  { label: "Perangkat",      desc: "Kelola data radio POC",        href: "/devices",  icon: Smartphone, color: "text-slate-600" },
  { label: "Import",         desc: "Unggah Excel / CSV",           href: "/imports",  icon: Upload,     color: "text-violet-600" },
  { label: "File Dokumen",   desc: "Unduh DOCX & PDF",             href: "/files",    icon: Files,      color: "text-emerald-600" },
];

/* ── Report Row ─────────────────────────────────────────────────────────── */
function ReportRow({ report }: { report: Report }) {
  const sc = statusConfig[report.status] ?? { dot: "bg-slate-300", label: report.status };
  return (
    <Link
      href={`/reports/${report.id}`}
      className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-slate-50"
    >
      <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${sc.dot}`} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">
          {report.area}
          <span className="font-normal text-slate-400"> · {report.region}</span>
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-400">
          {formatPeriod(report.periodStart, report.periodEnd)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge status={report.status} />
        <span className="text-[10px] text-slate-400">{timeAgo(report.updatedAt)}</span>
      </div>
      <ChevronRight size={14} className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
    </Link>
  );
}

/* ── File Row ───────────────────────────────────────────────────────────── */
function FileRow({ file }: { file: ReportFile }) {
  const fileName = file?.fileName || "";
  const ext = fileName.split(".").pop()?.toUpperCase() ?? "FILE";

  const meta =
    ext === "DOCX"
      ? { icon: FileSpreadsheet, iconColor: "text-blue-500", bg: "bg-blue-50", label: "text-blue-700" }
      : ext === "PDF"
      ? { icon: FileText,        iconColor: "text-red-500",  bg: "bg-red-50",  label: "text-red-700" }
      : { icon: Files,           iconColor: "text-slate-400", bg: "bg-slate-100", label: "text-slate-600" };

  const FileIcon = meta.icon;

  const sizeLabel = file?.fileSize
    ? file.fileSize >= 1024 * 1024
      ? `${(file.fileSize / (1024 * 1024)).toFixed(1)} MB`
      : `${(file.fileSize / 1024).toFixed(0)} KB`
    : null;

  return (
    <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-slate-50">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.bg}`}>
        <FileIcon size={15} className={meta.iconColor} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-700">{fileName || "Dokumen"}</p>
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className={`rounded px-1.5 py-px text-[9px] font-bold ${meta.bg} ${meta.label}`}>{ext}</span>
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

/* ── Empty state ────────────────────────────────────────────────────────── */
function EmptyState({ icon: Icon, title, desc }: { icon: React.ElementType; title: string; desc: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
        <Icon size={20} className="text-slate-300" />
      </span>
      <p className="text-sm font-medium text-slate-600">{title}</p>
      <p className="text-xs text-slate-400">{desc}</p>
    </div>
  );
}

/* ── Skeleton ───────────────────────────────────────────────────────────── */
function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard">
      <span className="sr-only">Loading dashboard</span>
      <div className="space-y-1">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-6 w-48" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0,1,2,3].map(i => (
          <div key={i} className="rounded-xl border border-slate-200 bg-white px-4 py-4">
            <Skeleton className="h-3 w-20 mb-2" />
            <Skeleton className="h-8 w-10" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0,1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0,1].map(i => (
          <div key={i} className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-3"><Skeleton className="h-4 w-28" /></div>
            <div className="p-3 space-y-1">
              {[0,1,2].map(j => <Skeleton key={j} className="h-12 rounded-lg" />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Main ───────────────────────────────────────────────────────────────── */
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
        const fetchedLists = await Promise.all(
          r.slice(0, 5).map(async (rep) => {
            if (rep.reportFiles && Array.isArray(rep.reportFiles) && rep.reportFiles.length > 0) {
              return rep.reportFiles;
            }
            try {
              return await reportsApi.files(rep.id);
            } catch {
              return [] as ReportFile[];
            }
          }),
        );
        const all = fetchedLists.flat();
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
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Gagal memuat data: {error}
      </div>
    );

  const counts: Record<string, number> = {
    total:     reports.length,
    draft:     reports.filter(r => r.status === "DRAFT").length,
    generated: reports.filter(r => r.status === "GENERATED").length,
    review:    reports.filter(r => r.status === "REVIEW").length,
  };

  const recentReports = reports
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400">{formatDate()}</p>
          <h1 className="mt-0.5 text-xl font-semibold text-slate-900">
            {getGreeting()} 👋
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">PGNCom Regional I · Area Lampung</p>
        </div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          <Plus size={15} />
          Laporan Baru
        </Link>
      </div>

      {/* KPI */}
      <KpiRow counts={counts} />

      {/* Quick Actions */}
      <div>
        <p className="mb-2.5 text-xs font-medium text-slate-500">Aksi Cepat</p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {quickActions.map(({ label, desc, href, icon: Icon, color }) => (
            <Link
              key={href}
              href={href}
              className="group flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-sm"
            >
              <Icon size={18} className={color} />
              <div>
                <p className="text-sm font-medium text-slate-800">{label}</p>
                <p className="mt-0.5 text-xs text-slate-400 leading-snug">{desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Reports + Recent Files */}
      <div className="grid gap-4 lg:grid-cols-2">

        {/* Recent Reports */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-medium text-slate-800">Laporan Terbaru</h2>
            <Link
              href="/reports"
              className="inline-flex items-center gap-0.5 text-xs text-blue-600 hover:text-blue-700 transition-colors"
            >
              Lihat semua <ArrowRight size={11} />
            </Link>
          </div>
          <div className="p-2">
            {recentReports.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="Belum ada laporan"
                desc="Buat laporan bulanan pertama untuk memulai."
              />
            ) : (
              <div className="divide-y divide-slate-50">
                {recentReports.map(r => <ReportRow key={r.id} report={r} />)}
              </div>
            )}
          </div>
        </div>

        {/* Recent Files */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-medium text-slate-800">File Terbaru</h2>
            <Link
              href="/files"
              className="inline-flex items-center gap-0.5 text-xs text-blue-600 hover:text-blue-700 transition-colors"
            >
              Lihat semua <ArrowRight size={11} />
            </Link>
          </div>
          <div className="p-2">
            {files.length === 0 ? (
              <EmptyState
                icon={Files}
                title="Belum ada file"
                desc="Generate laporan untuk membuat file Word dan PDF."
              />
            ) : (
              <div className="divide-y divide-slate-50">
                {files.map(f => <FileRow key={f.id} file={f} />)}
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
