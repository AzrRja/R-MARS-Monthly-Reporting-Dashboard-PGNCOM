"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, PencilLine, Eye, CheckCircle2, ArrowRight, Files } from "lucide-react";
import { reportsApi } from "@/lib/api/reports";
import { authApi } from "@/lib/api/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import type { Report, ReportFile } from "@/lib/api/types";

const statMeta = [
  { key: "total", label: "Total Reports", icon: FileText, tint: "text-slate-600", bg: "bg-slate-100", hint: "All periods" },
  { key: "draft", label: "Draft", icon: PencilLine, tint: "text-[var(--color-warning-600)]", bg: "bg-[var(--color-warning-50)]", hint: "In progress" },
  { key: "review", label: "Review", icon: Eye, tint: "text-[var(--color-primary-600)]", bg: "bg-[var(--color-primary-50)]", hint: "Awaiting review" },
  { key: "generated", label: "Generated", icon: CheckCircle2, tint: "text-[var(--color-success-600)]", bg: "bg-[var(--color-success-50)]", hint: "DOCX ready" },
] as const;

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
          try {
            const f = await reportsApi.files(rep.id);
            all.push(...f);
          } catch {}
        }
        setFiles(all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5));
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading)
    return (
      <div className="space-y-6">
        <span className="sr-only">Loading dashboard…</span>
        <div className="space-y-1">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="rounded-xl">
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-8 w-14" />
                <Skeleton className="h-3 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className="rounded-xl">
          <CardHeader><Skeleton className="h-5 w-36" /></CardHeader>
          <CardContent className="space-y-3 p-5">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-8" />)}
          </CardContent>
        </Card>
      </div>
    );

  if (error)
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="Regional monthly report operations at a glance." />
        <div role="alert" className="rounded-lg border border-[var(--color-danger-200)] bg-[var(--color-danger-50)] p-4 text-sm text-[var(--color-danger-700)]">
          Failed to load: {error}
        </div>
      </div>
    );

  if (reports.length === 0)
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="Regional monthly report operations at a glance." />
        <Card className="rounded-xl">
          <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[var(--color-primary-50)] to-[var(--color-primary-100)] shadow-sm">
              <FileText size={24} className="text-[var(--color-primary-600)]" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-semibold text-slate-900">No reports yet</p>
              <p className="mt-1 text-sm text-slate-500">Create your first report to get started.</p>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary-600)] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[var(--color-primary-700)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-600)] focus-visible:ring-offset-2"
            >
              Create report <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
    );

  const counts: Record<string, number> = {
    total: reports.length,
    draft: reports.filter((r) => r.status === "DRAFT").length,
    generated: reports.filter((r) => r.status === "GENERATED").length,
    review: reports.filter((r) => r.status === "REVIEW").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Regional monthly report operations at a glance." />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statMeta.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.key} interactive className="rounded-xl">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium uppercase tracking-wide text-slate-500">{s.label}</div>
                  <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-slate-900">{counts[s.key]}</div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-400">{s.hint}</div>
                </div>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${s.bg} shadow-sm`}>
                  <Icon size={20} className={s.tint} aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Recent Reports</h2>
          <Link href="/reports" className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-[var(--color-primary-600)] transition-colors hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-700)]">
            View all <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div className="rp-scroll overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4">Period</th><th className="pr-4">Region</th><th className="pr-4">Area</th><th className="pr-4">Status</th><th className="pr-4">Version</th><th>Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.slice(0, 5).map((r) => (
                  <tr key={r.id} className="group border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/80">
                    <td className="py-3 pr-4 tabular-nums text-slate-700">{r.periodStart.slice(0, 10)} → {r.periodEnd.slice(0, 10)}</td>
                    <td className="pr-4 text-slate-600">{r.region}</td><td className="pr-4 text-slate-600">{r.area}</td>
                    <td className="pr-4"><Badge status={r.status} /></td>
                    <td className="pr-4 tabular-nums text-slate-500">v{r.reportVersion}</td>
                    <td><Link href={`/reports/${r.id}`} className="inline-flex items-center gap-1 rounded px-2 py-1 text-sm font-medium text-[var(--color-primary-600)] transition-colors hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-700)]">View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Recent Generated Files</h2>
          <Link href="/files" className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-[var(--color-primary-600)] transition-colors hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-700)]">
            View all <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          {files.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                <Files size={20} className="text-slate-400" aria-hidden="true" />
              </span>
              <div className="text-sm text-slate-500">No generated files yet.</div>
            </div>
          ) : (
            <div className="rp-scroll overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4">Filename</th><th className="pr-4">Size</th><th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((f) => (
                    <tr key={f.id} className="group border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/80">
                      <td className="max-w-xs truncate py-3 pr-4 text-slate-700">{f.fileName}</td>
                      <td className="pr-4 tabular-nums text-slate-500">{f.fileSize ? `${(f.fileSize / 1024).toFixed(0)} KB` : "-"}</td>
                      <td className="tabular-nums text-slate-500">{new Date(f.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader className="px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Validation Overview</h2></CardHeader>
        <CardContent className="px-5 pb-5">
          <p className="text-sm leading-relaxed text-slate-600">
            Per-report validation available on report detail page. Section 2.3 is BLOCKED_WITH_RAW (expected); sections 2.1, 2.2, 2.4–2.7 READY/READY_WITH_CAVEATS.
          </p>
          <Link href="/reports" className="mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-[var(--color-primary-600)] transition-colors hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-700)]">
            Open Reports → Validate <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
