"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Pencil, Trash2 } from "lucide-react";
import { reportsApi } from "@/lib/api/reports";
import { authApi, roleCan } from "@/lib/api/auth";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EditReportModal } from "@/components/report/EditReportModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toast } from "@/components/ui/Toast";
import type { Report } from "@/lib/api/types";

export default function ReportsPage() {
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState<string | undefined>("ADMIN");
  const [areas, setAreas] = useState<{ code: string; name: string }[]>([]);
  const [editingReport, setEditingReport] = useState<Report | null>(null);
  const [deletingReport, setDeletingReport] = useState<Report | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function confirmDeleteReport() {
    if (!deletingReport) return;
    setDeletingId(deletingReport.id);
    try {
      await reportsApi.remove(deletingReport.id);
      setReports((prev) => prev.filter((r) => r.id !== deletingReport.id));
      toast.success("Laporan berhasil dihapus!");
      setDeletingReport(null);
    } catch (e: any) {
      toast.error(e.message || "Gagal menghapus laporan.");
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    authApi.me()
      .then((u) => setRole(u.role))
      .catch((e: any) => {
        if (e?.message?.includes("401") || e?.message?.includes("Unauthorized")) {
          router.push("/login");
        }
      });
    fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3100"}/areas`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setAreas(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const r = await reportsApi.list();
        setReports(r);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter(
      (r) =>
        (!area || r.area === area) &&
        (!status || r.status === status) &&
        (!q ||
          r.region.toLowerCase().includes(q) ||
          r.area.toLowerCase().includes(q) ||
          r.periodStart.slice(0, 10).includes(q)),
    );
  }, [reports, area, status, search]);

  if (loading)
    return (
      <div className="space-y-6">
        <span className="sr-only">Loading reports… Memuat laporan…</span>
        <PageHeader title="Laporan Bulanan" description="Daftar laporan pemeliharaan bulanan resmi (Monthly Reports)" />
        <Card><CardContent className="p-4"><SkeletonRows rows={6} /></CardContent></Card>
      </div>
    );

  if (error) return (
    <div className="space-y-6">
      <PageHeader title="Laporan Bulanan" description="Daftar laporan pemeliharaan bulanan resmi (Monthly Reports)" />
      <ErrorAlert message={`Gagal memuat laporan: ${error}`} />
    </div>
  );

  const canCreate = role === undefined || roleCan(role, "create");
  const canEdit = role === undefined || roleCan(role, "edit");
  const canDelete = role === undefined || roleCan(role, "delete");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Bulanan"
        description="Daftar laporan pemeliharaan bulanan resmi (Monthly Reports)"
        actions={canCreate && (
          <Link href="/reports/new"><Button>+ Buat Laporan</Button></Link>
        )}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Cari laporan"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari area, wilayah, periode…"
            className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-sm transition-colors focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={area}
          onChange={(e) => setArea(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm transition-colors focus:border-blue-500 focus:outline-none"
          aria-label="Filter area"
        >
          <option value="">Semua Area</option>
          {areas.map(a => <option key={a.code} value={a.code}>{a.name || a.code}</option>)}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm transition-colors focus:border-blue-500 focus:outline-none"
          aria-label="Filter status"
        >
          <option value="">Semua Status</option>
          <option>DRAFT</option>
          <option>REVIEW</option>
          <option>GENERATED</option>
          <option>ARCHIVED</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-500">
            Tidak ada laporan yang sesuai dengan filter pencarian.
            <span className="sr-only">No reports match filter.</span>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="rp-scroll overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-2">Periode</th>
                    <th>Wilayah</th>
                    <th>Area</th>
                    <th>Status</th>
                    <th>Versi</th>
                    <th>Diterbitkan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/60">
                      <td className="px-4 py-2 tabular-nums">{r.periodStart.slice(0, 10)} → {r.periodEnd.slice(0, 10)}</td>
                      <td>{r.region}</td>
                      <td>{r.area}</td>
                      <td><Badge status={r.status} /></td>
                      <td className="tabular-nums">v{r.reportVersion}</td>
                      <td className="tabular-nums">{r.generatedAt ? new Date(r.generatedAt).toLocaleDateString("id-ID") : "-"}</td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-3">
                          <Link href={`/reports/${r.id}`} className="font-medium text-[var(--color-primary-600)] hover:text-[var(--color-primary-700)]">Lihat Detail</Link>
                          {r.status !== "ARCHIVED" && <Link href={`/reports/${r.id}`} className="text-slate-600 hover:text-slate-800">Generate</Link>}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setEditingReport(r)}
                              className="text-slate-500 hover:text-slate-800 transition-colors"
                              title="Edit laporan"
                              aria-label={`Edit report ${r.id}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeletingReport(r)}
                              disabled={deletingId === r.id}
                              className="text-rose-500 hover:text-rose-700 transition-colors disabled:opacity-50"
                              title="Hapus laporan"
                              aria-label={`Delete report ${r.id}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <EditReportModal
        open={!!editingReport}
        report={editingReport}
        onClose={() => setEditingReport(null)}
        onSuccess={(updated) => {
          setReports(prev => prev.map(r => r.id === updated.id ? { ...r, ...updated } : r));
        }}
      />
      <ConfirmDialog
        open={!!deletingReport}
        title="Konfirmasi Hapus Laporan"
        message={deletingReport ? `Apakah Anda yakin ingin menghapus laporan Area ${deletingReport.area} (${deletingReport.periodStart.slice(0, 10)} s.d. ${deletingReport.periodEnd.slice(0, 10)})? Seluruh data seksi 2.1 - 2.7, riwayat file generated, dan bukti foto terkait laporan ini akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.` : ""}
        confirmLabel="Hapus Laporan"
        variant="destructive"
        onConfirm={confirmDeleteReport}
        onCancel={() => setDeletingReport(null)}
      />
    </div>
  );
}
