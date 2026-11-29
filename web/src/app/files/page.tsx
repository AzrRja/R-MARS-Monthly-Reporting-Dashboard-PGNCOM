"use client";
import { useEffect, useState } from "react";
import { Files, FileText, FileDown, Eye } from "lucide-react";
import { reportsApi } from "@/lib/api/reports";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DocumentPreviewModal } from "@/components/ui/DocumentPreview";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ReportFile } from "@/lib/api/types";

export default function FilesPage() {
  const [files, setFiles] = useState<(ReportFile & { reportArea?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<(ReportFile & { reportArea?: string }) | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const reports = await reportsApi.list();
        const all: (ReportFile & { reportArea?: string })[] = [];
        for (const r of reports) {
          if (r.reportFiles && Array.isArray(r.reportFiles) && r.reportFiles.length > 0) {
            r.reportFiles.forEach((x) => all.push({ ...x, reportArea: r.area }));
          } else {
            try {
              const f = await reportsApi.files(r.id);
              f.forEach((x) => all.push({ ...x, reportArea: r.area }));
            } catch {}
          }
        }
        all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setFiles(all);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function downloadBlob(promise: Promise<Blob>, fileName: string, key: string) {
    setDlError(null);
    setDownloading(key);
    try {
      const blob = await promise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setDlError(`Download failed: ${e.message}`);
    } finally {
      setDownloading(null);
    }
  }

  async function downloadWord(f: ReportFile) {
    const wordName = f.fileName.toLowerCase().endsWith(".docx") ? f.fileName : `${f.fileName}.docx`;
    return downloadBlob(reportsApi.download(f.reportId, f.id), wordName, `${f.id}-word`);
  }

  async function downloadPdf(f: ReportFile) {
    const pdfName = f.fileName.replace(/\.docx$/i, ".pdf");
    return downloadBlob(reportsApi.downloadPdf(f.reportId, f.id), pdfName, `${f.id}-pdf`);
  }

  async function previewPdf(f: ReportFile) {
    return reportsApi.preview(f.reportId, f.id);
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <span className="sr-only">Loading files… Memuat dokumen…</span>
        <PageHeader title="File Dokumen Laporan" description="Arsip dokumen resmi Word (DOCX) dan PDF hasil penerbitan laporan (Generated Files)." />
        <Card>
          <CardContent className="p-4">
            <SkeletonRows rows={6} />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="File Dokumen Laporan" description="Arsip dokumen resmi Word (DOCX) dan PDF hasil penerbitan laporan (Generated Files)." />
        <ErrorAlert message={`Gagal memuat dokumen: ${error}`} />
      </div>
    );
  }

  return (
    <div className="rp-animate-in space-y-6">
      <PageHeader
        title="File Dokumen Laporan"
        description="Arsip dokumen resmi Word (DOCX) dan PDF hasil penerbitan laporan (Generated Files)."
        actions={files.length > 0 && <span className="text-xs text-slate-500 font-medium">{files.length} dokumen</span>}
      />
      {dlError && <ErrorAlert message={dlError} />}
      {files.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={<Files size={22} aria-hidden="true" />}
              title="Belum ada file dokumen."
              description="Dokumen laporan yang telah diterbitkan akan muncul di sini."
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="rp-scroll overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3">Nama File</th>
                    <th className="px-4 py-3">Laporan</th>
                    <th className="px-4 py-3">Versi</th>
                    <th className="px-4 py-3">Ukuran</th>
                    <th className="px-4 py-3">Dibuat</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {files.map((f) => (
                    <tr key={f.id} className="transition-colors hover:bg-slate-50/60">
                      <td className="max-w-xs truncate px-4 py-3 font-medium text-slate-800">{f.fileName}</td>
                      <td className="px-4 py-3 text-slate-600">{f.reportArea || f.reportId.slice(0, 6)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{f.templateVersion.slice(0, 8)}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {f.fileSize ? `${(f.fileSize / 1024).toFixed(0)} KB` : "-"}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {new Date(f.createdAt).toLocaleDateString("id-ID")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPreviewFile(f)}
                            aria-label={`Preview ${f.fileName}`}
                          >
                            <Eye size={14} aria-hidden="true" />
                            Pratinjau
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => downloadWord(f)}
                            disabled={downloading === `${f.id}-word`}
                            aria-label={`Download Word ${f.fileName}`}
                          >
                            <FileText size={14} aria-hidden="true" />
                            {downloading === `${f.id}-word` ? "Mengunduh…" : "Unduh Word"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadPdf(f)}
                            disabled={downloading === `${f.id}-pdf`}
                            aria-label={`Download PDF ${f.fileName}`}
                          >
                            <FileDown size={14} aria-hidden="true" />
                            {downloading === `${f.id}-pdf` ? "Mengunduh…" : "Unduh PDF"}
                          </Button>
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
      <p className="text-xs text-slate-500">
        Pengunduhan dokumen menggunakan verifikasi compound ownership (reportId + fileId). Aman tanpa ekspos path sistem berkas.
      </p>

      {previewFile && (
        <DocumentPreviewModal
          open={!!previewFile}
          title={`Preview ${previewFile.fileName}`}
          fileName={previewFile.fileName}
          loadPreview={() => previewPdf(previewFile)}
          onClose={() => setPreviewFile(null)}
          onDownload={() => downloadPdf(previewFile)}
        />
      )}
    </div>
  );
}
