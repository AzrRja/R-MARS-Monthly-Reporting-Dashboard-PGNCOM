"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { attachmentsApi } from "@/lib/api/imports";
import type { PermitAttachment } from "@/lib/api/types";

// Mirrors the backend permit policy (AGENTS §15 / permit.util). Client-side
// checks give fast feedback; the server re-verifies signatures and size.
const MAX_PERMIT_BYTES = 10 * 1024 * 1024;
const PERMIT_MIME_ALLOW = new Set(["application/pdf", "image/png", "image/jpeg"]);

function humanSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function errMessage(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === "string" && e) return e;
  return fallback;
}

/**
 * Surat Izin Masuk Instalasi — a separate scanned attachment.
 * Reuses the existing /attachments/permit endpoints. The permit is never
 * embedded into the generated DOCX/PDF; it lives alongside the report.
 */
export function PermitAttachmentPanel({
  reportId,
  canManage,
  onPermitChange,
}: {
  reportId: string;
  canManage: boolean;
  onPermitChange?: (hasPermit: boolean) => void;
}) {
  const [items, setItems] = useState<PermitAttachment[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<null | "upload" | "remove">(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Newest first (API orders by createdAt desc); the visible permit is the latest.
  const current = items[0] ?? null;

  const load = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const list = await attachmentsApi.listPermit(reportId);
      const itemsList = Array.isArray(list) ? list : [];
      setItems(itemsList);
      onPermitChange?.(itemsList.length > 0);
      setStatus("ready");
    } catch (e) {
      setError(errMessage(e, "Gagal memuat lampiran izin."));
      setStatus("error");
    }
  }, [reportId, onPermitChange]);

  useEffect(() => { load(); }, [load]);

  // Build an in-panel preview for image permits only (PDFs get a link icon).
  // State is set from the async callback (never synchronously in the effect);
  // the url is keyed by id so a stale image is never shown for another permit.
  useEffect(() => {
    let revoked = false;
    let objectUrl: string | null = null;
    const rec = current;
    if (rec && rec.mimeType.startsWith("image/")) {
      attachmentsApi.downloadPermit(reportId, rec.id)
        .then((blob) => {
          if (revoked) return;
          objectUrl = URL.createObjectURL(blob);
          setPreview({ id: rec.id, url: objectUrl });
        })
        .catch(() => { /* no preview; the card still shows file metadata */ });
    }
    return () => { revoked = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [reportId, current]);

  const previewUrl = preview && current && preview.id === current.id ? preview.url : null;

  async function doUpload(file: File, isReplace: boolean) {
    if (busy) return; // prevent accidental duplicate submissions
    setBusy("upload");
    setError(null);
    setNotice(null);
    try {
      await attachmentsApi.uploadPermit(reportId, file);
      if (isReplace && current) {
        // Replace = upload new, then drop the previous record (existing endpoint).
        // If the drop fails we still refresh so the newest is shown, and warn.
        try { await attachmentsApi.deletePermit(current.id); }
        catch { setNotice("Lampiran baru tersimpan, namun lampiran lama gagal dihapus."); }
      }
      await load();
      setNotice(isReplace ? "Lampiran izin berhasil diganti." : "Lampiran izin berhasil diunggah.");
    } catch (e) {
      setError(errMessage(e, "Gagal mengunggah lampiran izin."));
    } finally {
      setBusy(null);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!file) return;
    setError(null);
    setNotice(null);
    if (!PERMIT_MIME_ALLOW.has(file.type)) {
      setError("Format tidak didukung. Gunakan PDF, PNG, atau JPEG.");
      return;
    }
    if (file.size > MAX_PERMIT_BYTES) {
      setError("Ukuran file melebihi 10MB.");
      return;
    }
    const isReplace = !!current;
    void doUpload(file, isReplace);
  }

  async function doRemove() {
    if (!current || busy) return;
    setBusy("remove");
    setError(null);
    setNotice(null);
    try {
      await attachmentsApi.deletePermit(current.id);
      setConfirmRemove(false);
      await load();
      setNotice("Lampiran izin dihapus.");
    } catch (e) {
      setError(errMessage(e, "Gagal menghapus lampiran izin."));
    } finally {
      setBusy(null);
    }
  }

  async function doDownload() {
    if (!current) return;
    try {
      const blob = await attachmentsApi.downloadPermit(reportId, current.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = current.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(errMessage(e, "Gagal mengunduh lampiran izin."));
    }
  }

  return (
    <Card aria-label="Surat Izin Masuk Instalasi">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Surat Izin Masuk Instalasi</h2>
          {current && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Terlampir</span>}
        </div>
        <p className="mt-1 text-xs text-slate-500">Lampiran terpisah (PDF/PNG/JPEG, maks 10MB). Tidak disertakan ke dalam DOCX/PDF.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {status === "loading" && <div className="h-16 rp-skeleton" />}

        {status === "error" && (
          <div className="space-y-2">
            {error && <ErrorAlert message={error} />}
            <Button size="sm" variant="outline" onClick={() => load()}>Coba lagi</Button>
          </div>
        )}

        {status === "ready" && (
          <>
            {error && <ErrorAlert message={error} />}

            {!current ? (
              <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                Belum ada lampiran surat izin.
              </div>
            ) : (
              <div className="flex flex-wrap items-start gap-3">
                {previewUrl ? (
                  <img src={previewUrl} alt={`Pratinjau ${current.fileName}`} className="h-24 w-24 rounded-md border border-slate-200 bg-white object-contain" />
                ) : (
                  <div className="grid h-24 w-24 place-items-center rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-500" aria-hidden="true">
                    {current.mimeType === "application/pdf" ? "PDF" : "FILE"}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{current.fileName}</div>
                    <div className="text-xs text-slate-500">
                      {current.mimeType} • {humanSize(current.fileSize)} • {new Date(current.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => window.open(attachmentsApi.permitFileUrl(reportId, current.id), "_blank", "noopener,noreferrer")} aria-label={`Buka ${current.fileName}`}>Lihat</Button>
                    <Button size="sm" variant="outline" onClick={doDownload} aria-label={`Unduh ${current.fileName}`}>Unduh</Button>
                  </div>
                </div>
              </div>
            )}

            {canManage && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={inputRef}
                    id={`permit-file-${reportId}`}
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    className="sr-only"
                    aria-label="Pilih file surat izin"
                    disabled={busy !== null}
                    onChange={onPick}
                  />
                  <Button
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => inputRef.current?.click()}
                    aria-label={current ? "Ganti surat izin" : "Unggah surat izin"}
                  >
                    {busy === "upload" ? "Mengunggah..." : current ? "Ganti" : "Unggah"}
                  </Button>
                  {current && !confirmRemove && (
                    <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setConfirmRemove(true)} aria-label="Hapus surat izin">Hapus</Button>
                  )}
                  {current && confirmRemove && (
                    <div className="flex items-center gap-2" role="group" aria-label="Konfirmasi hapus lampiran">
                      <span className="text-xs text-slate-600">Hapus lampiran izin?</span>
                      <Button size="sm" variant="destructive" disabled={busy !== null} onClick={doRemove} aria-label="Konfirmasi hapus">
                        {busy === "remove" ? "Menghapus..." : "Ya, hapus"}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setConfirmRemove(false)} aria-label="Batal hapus">Batal</Button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-400">Hanya ADMIN yang dapat mengunggah, mengganti, atau menghapus.</p>
              </div>
            )}

            {notice && <div role="status" className="text-xs text-emerald-700">{notice}</div>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
